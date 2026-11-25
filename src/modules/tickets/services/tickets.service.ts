import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type { Prisma } from 'src/generated/prisma/client';
import { SeatsService } from '../../seats/services/seats.service';
import { TicketsRepository } from '../tickets.repository';
import { TicketQrService } from './ticket-qr.service';
import { SeatSegmentRange } from 'src/common/utils/seat-label';
import {
  getShowtimeEnd,
  getShowtimeStart,
} from 'src/common/utils/showtime-time';
import { todayInZone } from 'src/common/utils/time-zone';
import { SHOWTIME_REMINDER_LEAD_HOURS } from 'src/common/constants/booking';
import { NotificationsService } from '../../notifications/notifications.service';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import type { TicketPage } from '../interfaces/ticket-page.interface';
import type { TicketDetail } from '../interfaces/ticket-detail.interface';
import type { TicketSummary } from '../interfaces/ticket-summary.interface';
import type { AdminTicketSummary } from '../interfaces/admin-ticket.interface';
import type { AdminTicketDetail } from '../interfaces/admin-ticket-detail.interface';
import type { AdminGetTicketsDto } from '../dto/admin-get-tickets.dto';
import { toTicketDetail, toTicketSummary } from '../mappers/ticket.mapper';
import { classifyTicketBucket } from '../utils/ticket-obligation.util';
import {
  toAdminTicketDetail,
  toAdminTicketSummary,
} from '../mappers/admin-tickets.mapper';

/** Reads + issuance. Ticket = entitlement (ownerId, transferable) ≠ payer (booking.userId, refund route) — never merge. */
@Injectable()
export class TicketsService {
  private readonly logger = new Logger(TicketsService.name);

  constructor(
    private readonly repository: TicketsRepository,
    private readonly seatsService: SeatsService,
    private readonly qrService: TicketQrService,
    private readonly notificationsService: NotificationsService,
    private readonly redisLock: RedisLockService,
  ) {}

  /** Mint inside the payment transaction — paid-without-ticket must never exist. */
  async issueTicketForPaidBooking(
    bookingId: string,
    ownerId: string,
    client: Prisma.TransactionClient,
  ) {
    return client.ticket.create({
      data: {
        bookingId,
        ownerId,
        qrToken: this.qrService.mintQrToken(),
        status: 'active',
      },
    });
  }

  /**
   * Hand the entitlement over inside the transfer-payment transaction. The new
   * QR token is minted here (never reused: the sender's credential may already
   * be in someone's screenshot), and the write is conditional on the sender
   * still owning an active ticket — `null` means the deal lost its race and the
   * caller must refund instead of settling.
   */
  async moveTicketOwnership(
    ticketId: string,
    senderId: string,
    recipientId: string,
    client: Prisma.TransactionClient,
  ): Promise<string | null> {
    const qrToken = this.qrService.mintQrToken();
    const claimed = await this.repository.claimOwnership(
      ticketId,
      senderId,
      recipientId,
      qrToken,
      client,
    );
    return claimed.count === 1 ? qrToken : null;
  }

  /**
   * Upcoming = usable only: mine + active + paid + show not ended + no open
   * transfer offer. A ticket with an open money obligation never lands here
   * — `classifyTicketBucket` gives processing precedence over usability.
   */
  async getUpcomingTickets(
    ownerId: string,
    page: number,
    limit: number,
  ): Promise<TicketPage<TicketSummary>> {
    const rows = await this.repository.getTicketsByOwnerId(ownerId);
    const now = new Date();
    const upcoming = rows
      .filter(
        (ticket) => classifyTicketBucket(ticket, ownerId, now) === 'upcoming',
      )
      // Soonest screening first — the card grid reads as a countdown, and
      // pagination makes a client-side resort wrong anyway.
      .sort(
        (a, b) =>
          getShowtimeStart(a.booking.showtime).getTime() -
          getShowtimeStart(b.booking.showtime).getTime(),
      );
    return this.paginateTicketPage(
      await this.toSummaries(upcoming, ownerId),
      page,
      limit,
    );
  }

  /**
   * Processing = open money obligations: an unresolved refund
   * (`pending`/`processing`/`failed` — failed still needs a human) on a
   * settlement payment the viewer paid for the ticket, a transferred-away
   * ticket whose booking-settlement refund is still open, or a ticket whose
   * accepted transfer is waiting on the recipient's payment.
   */
  async getProcessingTickets(
    ownerId: string,
    page: number,
    limit: number,
  ): Promise<TicketPage<TicketSummary>> {
    const rows = await this.repository.getTicketsForPast(ownerId);
    const now = new Date();
    const processing = rows.filter(
      (ticket) => classifyTicketBucket(ticket, ownerId, now) === 'processing',
    );
    return this.paginateTicketPage(
      await this.toSummaries(processing, ownerId),
      page,
      limit,
    );
  }

  /**
   * Past = history: everything that is neither usable nor still owed. My
   * settled tickets **plus** the tickets I transferred away — ownership moved
   * on accept, so they vanish from the owned set and would otherwise leave no
   * trace. A ticket only lands here once every money obligation is resolved:
   * a transferred-away ticket whose settlement refund is still in flight
   * stays in `processing`, not here.
   */
  async getPastTickets(
    ownerId: string,
    page: number,
    limit: number,
  ): Promise<TicketPage<TicketSummary>> {
    const rows = await this.repository.getTicketsForPast(ownerId);
    const now = new Date();
    const past = rows.filter(
      (ticket) => classifyTicketBucket(ticket, ownerId, now) === 'past',
    );
    return this.paginateTicketPage(
      await this.toSummaries(past, ownerId),
      page,
      limit,
    );
  }

  /**
   * Detail — readable by three viewers, everyone else → 404: the owner; the
   * recipient of an **open** transfer (they need the movie/seats/price to
   * decide and to pay); and the sender of a **settled** transfer (the ticket
   * left their account, but their own history must stay openable). The QR
   * credential stays owner-only **and** requires a usable ticket: a pending
   * recipient, a settled sender, a used/expired/refunded ticket or one
   * mid-transfer gets `qrToken: null` (and no `qrCode`).
   */
  async getTicketDetail(
    ticketId: string,
    viewerId: string,
  ): Promise<TicketDetail> {
    const ticket = await this.repository.getTicketDetail(ticketId);

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const isOwner = ticket.ownerId === viewerId;
    const isOpenTransferRecipient = ticket.transfers.some(
      (transfer) =>
        transfer.status !== 'accepted' && transfer.recipientId === viewerId,
    );
    const isSettledSender = ticket.transfers.some(
      (transfer) =>
        transfer.status === 'accepted' && transfer.senderId === viewerId,
    );
    if (!isOwner && !isOpenTransferRecipient && !isSettledSender) {
      throw new NotFoundException('Ticket not found');
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      ticket.booking.showtime.roomId,
      ticket.booking.seats.map((row) => row.seat.rowLabel),
    );

    const detail = toTicketDetail(ticket, segments, viewerId);
    // The signed scan payload needs the secret, so the pure mapper cannot
    // build it — attached here, and only when the mapper kept the credential
    // (owner view of a usable ticket). A used/expired/refunded ticket or a
    // pending recipient gets no payload, so the FE renders no QR at all.
    if (detail.viewerRole === 'owner' && detail.qrToken) {
      detail.qrCode = this.qrService.buildQrScanPayload(
        ticket.id,
        detail.qrToken,
      );
    }
    return detail;
  }

  // ─── Admin surface ────────────────────────────────────────────────────

  /** Admin ticket table: DB-paginated, filtered by status/date/owner search. */
  async getAdminTickets(query: AdminGetTicketsDto): Promise<{
    tickets: AdminTicketSummary[];
    pagination: {
      total: number;
      totalPages: number;
      page: number;
      limit: number;
      hasNextPage: boolean;
    };
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.adminTicketWhere(query);

    const [rows, total] = await Promise.all([
      this.repository.getAdminTickets({
        where,
        skip: (page - 1) * limit,
        take: limit,
        sort: query.sort,
        dir: query.dir,
      }),
      this.repository.countAdminTickets(where),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      tickets: rows.map(toAdminTicketSummary),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  /** Admin detail — no viewer scoping, no QR credential. */
  async getAdminTicketDetail(ticketId: string): Promise<AdminTicketDetail> {
    const ticket = await this.repository.getAdminTicketDetail(ticketId);
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      ticket.booking.showtime.roomId,
      ticket.booking.seats.map((row) => row.seat.rowLabel),
    );

    return toAdminTicketDetail(ticket, segments);
  }

  private adminTicketWhere(query: AdminGetTicketsDto) {
    const where: Prisma.TicketWhereInput = {};

    if (query.status) where.status = query.status;

    if (query.dateFrom || query.dateTo) {
      where.booking = {
        showtime: {
          date: {
            ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
            ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
          },
        },
      };
    }

    if (query.ownerSearch) {
      const term = query.ownerSearch.trim();
      where.OR = [
        { owner: { email: { contains: term, mode: 'insensitive' } } },
        { owner: { fullname: { contains: term, mode: 'insensitive' } } },
        {
          booking: { user: { email: { contains: term, mode: 'insensitive' } } },
        },
        {
          booking: {
            user: { fullname: { contains: term, mode: 'insensitive' } },
          },
        },
      ];
    }

    return where;
  }

  /**
   * Existence + ownership only. A caller whose operation must survive a
   * pending transfer (cancelling that transfer) stops here and owns its own
   * state guard.
   */
  async requireOwnedTicket(ticketId: string, ownerId: string) {
    const ticket = await this.repository.getTicketForMutation(ticketId);

    if (!ticket || ticket.ownerId !== ownerId) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  /** Mutation preamble: exists + mine + usable → guard row. */
  async requireActiveOwnedTicket(ticketId: string, ownerId: string) {
    const ticket = await this.requireOwnedTicket(ticketId, ownerId);
    this.assertTicketUsable(ticket);
    return ticket;
  }

  /**
   * Modify preamble. Opening a transfer revokes the QR, so the generic "not
   * active" answer would hide the real reason — report the transfer first.
   */
  async requireModifiableTicket(ticketId: string, ownerId: string) {
    const ticket = await this.requireOwnedTicket(ticketId, ownerId);
    if (ticket.transfers.length > 0) {
      throw new AppException({
        code: ERROR_CODES.TICKET_TRANSFER_PENDING,
        message: 'This ticket is in a pending transfer — cancel it first',
        status: HttpStatus.CONFLICT,
      });
    }
    this.assertTicketUsable(ticket);
    return ticket;
  }

  private assertTicketUsable(ticket: {
    status: string;
    revokedAt: Date | null;
  }): void {
    if (ticket.status !== 'active' || ticket.revokedAt) {
      throw new AppException({
        code: ERROR_CODES.TICKET_NOT_ACTIVE,
        message: 'Ticket is not active',
        status: HttpStatus.CONFLICT,
      });
    }
  }

  /**
   * Expiry sweep, every minute: an `active` ticket whose showtime ended becomes
   * `expired`, and every transfer still open on it is closed in the same
   * transaction — a ticket must never be `expired` while a transfer claims it.
   *
   * `expired` is stored (not derived) so every consumer of `ticket.status`
   * agrees — listing split, mutation guards, gate endpoint.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireOverdueTickets() {
    await this.redisLock.withLock(
      'cron:tickets:expire-overdue',
      120_000, // 2 minutes TTL
      async () => {
        const candidates = await this.repository.getActiveTicketsUpTo(
          new Date(),
        );
        const now = Date.now();

        const ids = candidates
          .filter(
            (ticket) => getShowtimeEnd(ticket.booking.showtime).getTime() < now,
          )
          .map((ticket) => ticket.id);

        if (ids.length === 0) return;

        const { expired, closedTransfers } =
          await this.repository.withTransaction(async (client) => {
            const expired = await this.repository.expireTickets(ids, client);
            const closedTransfers =
              await this.repository.expireOpenTransfersForTickets(ids, client);
            return { expired, closedTransfers };
          });
        this.logger.log(
          `cleanup: ${expired.count} expired tickets, ${closedTransfers.count} transfers closed`,
        );
      },
    );
  }

  /**
   * "Don't forget" sweep, every minute: an `active` ticket whose showtime starts
   * inside the reminder window gets one notice (12 h ahead by default).
   *
   * At-most-once by construction: `reminderSentAt` is claimed with a conditional
   * update BEFORE the notice is published, so a concurrent instance — or the
   * next tick — matches 0 rows. A delivery failure loses that reminder on
   * purpose: a duplicate nags, a miss just means the user relies on their ticket.
   *
   * A ticket sold inside the window is skipped (`issuedAt` after the reminder
   * mark) — the buyer cannot have forgotten a showtime they just booked.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async sendShowtimeReminders() {
    await this.redisLock.withLock(
      'cron:tickets:showtime-reminders',
      120_000, // 2 minutes TTL
      async () => {
        const now = new Date();
        const leadMs = SHOWTIME_REMINDER_LEAD_HOURS * 3_600_000;

        const candidates = await this.repository.getTicketsDueForReminder(
          todayInZone(now),
          new Date(now.getTime() + leadMs + 24 * 3_600_000),
        );

        for (const ticket of candidates) {
          const start = getShowtimeStart(ticket.booking.showtime);
          const lead = start.getTime() - now.getTime();
          if (lead <= 0 || lead > leadMs) continue;
          if (ticket.issuedAt.getTime() > start.getTime() - leadMs) continue;

          const claimed = await this.repository.claimReminder(ticket.id, now);
          if (claimed.count === 0) continue;

          void this.notificationsService.notifyShowtimeReminder({
            userId: ticket.ownerId,
            ticketId: ticket.id,
            movieTitle: ticket.booking.showtime.movie.title,
            showtimeStartAt: start.toISOString(),
          });
        }
      },
    );
  }

  private async toSummaries(
    rows: Awaited<ReturnType<TicketsRepository['getTicketsForPast']>>,
    viewerId: string,
  ): Promise<TicketSummary[]> {
    const byRoom = new Map<string, string[]>();
    for (const ticket of rows) {
      const roomId = ticket.booking.showtime.roomId;
      const labels = ticket.booking.seats.map((row) => row.seat.rowLabel);
      byRoom.set(roomId, [...(byRoom.get(roomId) ?? []), ...labels]);
    }
    const segmentsByRoom = new Map<string, Map<string, SeatSegmentRange>>();
    for (const [roomId, labels] of byRoom) {
      segmentsByRoom.set(
        roomId,
        await this.seatsService.loadSweetboxSegments(roomId, labels),
      );
    }
    return rows.map((ticket) =>
      toTicketSummary(
        ticket,
        segmentsByRoom.get(ticket.booking.showtime.roomId) ??
          new Map<string, SeatSegmentRange>(),
        viewerId,
      ),
    );
  }

  private paginateTicketPage<T>(
    items: T[],
    page: number,
    limit: number,
  ): TicketPage<T> {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * limit;
    return {
      items: items.slice(start, start + limit),
      pagination: {
        total,
        totalPages,
        page: safePage,
        limit,
        hasNextPage: safePage < totalPages,
      },
    };
  }
}
