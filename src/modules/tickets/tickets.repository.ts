import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma, TransferStatus } from 'src/generated/prisma/client';
import {
  TICKET_DETAIL_INCLUDE,
  TICKET_SUMMARY_INCLUDE,
} from './mappers/ticket.mapper';
import {
  ADMIN_TICKET_DETAIL_INCLUDE,
  ADMIN_TICKET_LIST_INCLUDE,
} from './mappers/admin-tickets.mapper';
import { CHECKIN_INCLUDE } from './mappers/checkin.mapper';
import { OPEN_TRANSFER_STATUSES } from './constants';
import type { AdminTicketSortField } from './types/admin-ticket-sort.type';
import { inSeatLockOrder } from 'src/common/utils/seat-lock-order.util';
import { resolveSettlementIdentity } from 'src/common/utils/settlement-identity.util';
import type { SortOrder } from 'src/common/types/sort-order.type';
import type { DatabaseClient } from 'src/common/types/database-client.type';

/**
 * Upcoming/past split is done in-memory: DATE+TIME showtime-end is not
 * comparable in a Prisma `where`, and per-user sets are tiny, so a single
 * indexed query per tab + split beats raw SQL. Upcoming reads the owned set;
 * past additionally pulls in the tickets I transferred away.
 */
@Injectable()
export class TicketsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
    options?: { maxWait?: number; timeout?: number },
  ): Promise<T> {
    return this.prisma.$transaction(fn, options);
  }

  // ── Listing / detail / mutation baseline ────────────────────────────────
  getTicketsByOwnerId(ownerId: string) {
    return this.prisma.ticket.findMany({
      where: { ownerId },
      include: TICKET_SUMMARY_INCLUDE,
      orderBy: { issuedAt: 'desc' },
    });
  }

  /**
   * Past list = what I own **plus** every ticket I transferred away (a settled
   * transfer moves `ownerId`, so the owned set no longer contains it). The
   * transferred-away arm rides `TicketTransfer @@index([senderId])`, and `some`
   * compiles to an `IN (subquery)` — a ticket matched by both arms still comes
   * back exactly once.
   */
  getTicketsForPast(viewerId: string) {
    return this.prisma.ticket.findMany({
      where: {
        OR: [
          { ownerId: viewerId },
          { transfers: { some: { senderId: viewerId, status: 'accepted' } } },
        ],
      },
      include: TICKET_SUMMARY_INCLUDE,
      orderBy: { issuedAt: 'desc' },
    });
  }

  getTicketDetail(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: TICKET_DETAIL_INCLUDE,
    });
  }

  getTicketForMutation(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        booking: {
          include: {
            // `room.cinemaId` decides whether a move stays inside one cinema;
            // `seats[].price` + type are the snapshot a swap must match.
            showtime: { include: { room: { select: { cinemaId: true } } } },
            seats: {
              select: {
                seatId: true,
                price: true,
                seat: { select: { seatTypeId: true } },
              },
            },
          },
        },
        transfers: {
          where: { status: { in: OPEN_TRANSFER_STATUSES } },
          select: { id: true },
        },
      },
    });
  }

  updateTicket(
    ticketId: string,
    data: Prisma.TicketUncheckedUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.update({ where: { id: ticketId }, data });
  }

  /**
   * Cancel's state transition. The `status: 'active'` clause is what makes two
   * concurrent cancels refund once: the loser re-checks the row after waiting on
   * the lock, matches 0 rows and rolls its whole transaction back — including
   * the refund row it was about to insert.
   */
  revokeTicketForRefund(
    ticketId: string,
    revokedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.updateMany({
      where: { id: ticketId, status: 'active' },
      data: { status: 'refunded', revokedAt },
    });
  }

  /**
   * Re-arm the QR of a ticket whose open transfer just lapsed. The `none` guard
   * matters: in the same instant the sender may have opened a *new* transfer
   * (the old row flipped out of the open set) and that transfer owns the
   * revoke. Under READ COMMITTED Postgres re-checks the clause after waiting on
   * the row lock, so an unconditional clear could otherwise wipe a newer revoke.
   */
  clearTicketRevokeIfNoOpenTransfer(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.updateMany({
      where: {
        id: ticketId,
        status: 'active',
        revokedAt: { not: null },
        transfers: { none: { status: { in: OPEN_TRANSFER_STATUSES } } },
      },
      data: { revokedAt: null },
    });
  }

  // ── Check-in ────────────────────────────────────────────────────────────
  /** Gate preamble: everything the staff response needs in one query. */
  getTicketForCheckin(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: CHECKIN_INCLUDE,
    });
  }

  /**
   * Conditional write — the DB decides the race, not a read-then-write. A
   * scan that loses to another scan (or to the expiry sweep) matches 0 rows.
   */
  markTicketUsed(ticketId: string, usedAt: Date) {
    return this.prisma.ticket.updateMany({
      where: { id: ticketId, status: 'active', revokedAt: null },
      data: { status: 'used', usedAt },
    });
  }

  /**
   * Sweep candidates. The date bound is widened by one day on purpose: the
   * `date` column is cinema wall-clock while `now` is a real instant, and the
   * DB session runs in UTC (see PrismaService) — near local midnight the two
   * can disagree by a day. The exact `showtimeEnd < now` check per row in the
   * service remains the real gate.
   */
  getActiveTicketsUpTo(date: Date) {
    const bound = new Date(date.getTime() + 24 * 3600_000);
    return this.prisma.ticket.findMany({
      where: {
        status: 'active',
        booking: { showtime: { date: { lte: bound } } },
      },
      select: {
        id: true,
        booking: {
          select: {
            showtime: {
              select: { date: true, startTime: true, endTime: true },
            },
          },
        },
      },
    });
  }

  /** `status: 'active'` in the filter keeps a concurrent check-in's `used` intact. */
  expireTickets(ids: string[], client: DatabaseClient = this.prisma) {
    return client.ticket.updateMany({
      where: { id: { in: ids }, status: 'active' },
      data: { status: 'expired' },
    });
  }

  /**
   * Reminder candidates. `date` is cinema wall clock (UTC-encoded) while the
   * window is a real instant, so the caller widens the bound by one day and the
   * exact `start within lead` check per row stays in the service. A revoked
   * ticket is skipped: its QR is frozen by an open transfer, so the current
   * owner cannot use it — the row stays unstamped for whoever ends up owning it.
   */
  getTicketsDueForReminder(earliestDate: Date, latestDate: Date) {
    return this.prisma.ticket.findMany({
      where: {
        status: 'active',
        revokedAt: null,
        reminderSentAt: null,
        booking: {
          showtime: { date: { gte: earliestDate, lte: latestDate } },
        },
      },
      select: {
        id: true,
        ownerId: true,
        issuedAt: true,
        booking: {
          select: {
            showtime: {
              select: {
                date: true,
                startTime: true,
                movie: { select: { title: true } },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Claim the one-shot reminder. `reminderSentAt: null` in the WHERE is the
   * dedupe: a second instance (or a second tick) matches 0 rows.
   */
  claimReminder(ticketId: string, sentAt: Date) {
    return this.prisma.ticket.updateMany({
      where: {
        id: ticketId,
        reminderSentAt: null,
        status: 'active',
        revokedAt: null,
      },
      data: { reminderSentAt: sentAt },
    });
  }

  /**
   * The showtime of an expired ticket is over, so every open transfer on it is
   * dead too. Without this the row stays open forever: the badge keeps claiming
   * a transfer in flight and the detail panel offers an offer nobody can accept
   * any more (`requireModificationWindow` rejects it).
   *
   * The accept window closes 2 hours before the showtime starts, so the
   * per-minute `TicketTransferService.expireLapsedTransfers` normally gets
   * there first — this pass is the safety net for rows that outlived it
   * (e.g. the API was down across the cutoff).
   */
  expireOpenTransfersForTickets(
    ids: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: {
        ticketId: { in: ids },
        status: { in: OPEN_TRANSFER_STATUSES },
      },
      data: { status: 'expired', paymentExpiresAt: null },
    });
  }

  // ── Transfer ────────────────────────────────────────────────────────────
  getUserByIdOrEmail(
    where: { id: string } | { email: string },
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.findUnique({
      where,
      // `status` lets the transfer flow refuse a banned recipient instead of
      // handing a dead account a paid entitlement.
      select: { id: true, status: true },
    });
  }

  /**
   * Sweep candidates: every still-open transfer (offer waiting, or accepted and
   * waiting for the money) on an `active` ticket. The set is inherently tiny
   * (≤1 per ticket, only while a deal is in flight) and the partial index
   * `ticket_transfer_one_open_per_ticket` covers it — so there is no date
   * pre-filter to get wrong. The per-row deadline is evaluated by the caller,
   * which is the one place that knows the window policy.
   */
  getOpenTransfers(client: DatabaseClient = this.prisma) {
    return client.ticketTransfer.findMany({
      where: {
        status: { in: OPEN_TRANSFER_STATUSES },
        ticket: { status: 'active' },
      },
      select: {
        id: true,
        status: true,
        senderId: true,
        recipientId: true,
        paymentExpiresAt: true,
        ticket: {
          select: {
            id: true,
            booking: {
              select: {
                showtime: { select: { date: true, startTime: true } },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Conditional close: only a row still in `fromStatus` flips, so a concurrent
   * accept/decline wins cleanly (the sweep reads `count === 0` and backs off)
   * and two API instances can run the same tick without double-notifying.
   */
  expireTransfer(
    transferId: string,
    fromStatus: TransferStatus,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: fromStatus },
      data: { status: 'expired', paymentExpiresAt: null },
    });
  }

  /** The open deal on a ticket (≤1 by the partial unique index). */
  getOpenTransferByTicketId(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: { ticketId, status: { in: OPEN_TRANSFER_STATUSES } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Decision preamble — includes the showtime so accept can re-check the mutation window. */
  getTransferById(transferId: string, client: DatabaseClient = this.prisma) {
    return client.ticketTransfer.findUnique({
      where: { id: transferId },
      include: {
        ticket: {
          include: { booking: { include: { showtime: true } } },
        },
      },
    });
  }

  createTransfer(
    data: Prisma.TicketTransferUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.create({ data });
  }

  /**
   * Accept is a pure state transition: the offer becomes payable for exactly
   * `paymentExpiresAt`. Conditional on `pending`, so a second accept (or a
   * decline that won the race) matches 0 rows instead of moving the deadline.
   */
  startTransferPaymentWindow(
    transferId: string,
    paymentExpiresAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: 'pending' },
      data: { status: 'awaiting_payment', paymentExpiresAt },
    });
  }

  /** Recipient walks away — from the offer or from an open payment window. */
  declineTransfer(
    transferId: string,
    recipientId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: {
        id: transferId,
        recipientId,
        status: { in: OPEN_TRANSFER_STATUSES },
      },
      data: { status: 'declined', paymentExpiresAt: null },
    });
  }

  /**
   * Sender withdraws. A live payment window is off-limits (the recipient may be
   * mid-checkout), but an `awaiting_payment` whose deadline passed is dead
   * weight and may be withdrawn immediately. The rule lives in SQL so a clock
   * skew cannot open a hole.
   */
  cancelTransfer(
    transferId: string,
    senderId: string,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: {
        id: transferId,
        senderId,
        OR: [
          { status: 'pending' },
          { status: 'awaiting_payment', paymentExpiresAt: { lte: now } },
        ],
      },
      data: { status: 'cancelled', paymentExpiresAt: null },
    });
  }

  /**
   * Close the recipient's attempts when a deal dies. Changing the method
   * re-opens a charge rather than leaving two `pending` rows behind — the
   * partial unique index would reject the second one anyway.
   */
  expirePendingPaymentsForTransfer(
    transferId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { transferId, kind: 'transfer', status: 'pending' },
      data: { status: 'expired', reason: null },
    });
  }

  /**
   * The single write that moves entitlement: conditional on the sender still
   * owning an active ticket, so a deal that lost the race (ticket refunded by a
   * concurrent cancel) cannot hand out a dead entitlement.
   */
  claimOwnership(
    ticketId: string,
    senderId: string,
    recipientId: string,
    qrToken: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.updateMany({
      where: { id: ticketId, ownerId: senderId, status: 'active' },
      data: { ownerId: recipientId, revokedAt: null, qrToken },
    });
  }

  /**
   * Cancel-after-transfer: the ticket arrived through a paid deal, so the
   * refund has to go back to the recipient's transfer charge, not the sender's
   * original order (which was already refunded when the deal settled).
   */
  getOwningAcceptedTransfer(
    ticketId: string,
    recipientId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: { ticketId, recipientId, status: 'accepted' },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, amount: true, settledPaymentId: true },
    });
  }

  /**
   * The charge that settled this deal. `settledPaymentId` was stamped by the
   * same conditional update that flipped the transfer to `accepted`; a late
   * duplicate transfer charge is successful too but must never be the refund
   * target. Rows predating the column resolve only when exactly ONE
   * successful charge exists; with several, the winner is unknowable and the
   * lookup reports `resolved: false` — never a timestamp guess.
   */
  async getTransferSettlementPayment(
    transferId: string,
    settledPaymentId: string | null,
    client: DatabaseClient = this.prisma,
  ) {
    const successful = await client.payment.findMany({
      where: { transferId, kind: 'transfer', status: 'success' },
      select: { id: true },
    });
    return resolveSettlementIdentity(settledPaymentId, successful);
  }

  // ── Modify ──────────────────────────────────────────────────────────────
  /**
   * Same movie, same cinema, different showtime. Cinema is fixed at purchase:
   * crossing it is a new order, not a modification.
   */
  getEligibleShowtimes(
    movieId: string,
    excludeShowtimeId: string,
    cinemaId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.showtime.findMany({
      where: { movieId, id: { not: excludeShowtimeId }, room: { cinemaId } },
      // `format` is part of the response contract: the zod schema rejects a row
      // without it, so the include and the schema must move together.
      include: { format: true, room: { include: { cinema: true } } },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  getShowtimeForModify(
    showtimeId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.showtime.findUnique({
      where: { id: showtimeId },
      select: {
        id: true,
        movieId: true,
        roomId: true,
        date: true,
        startTime: true,
        room: { select: { cinemaId: true } },
      },
    });
  }

  /** Pre-check for the friendly 409; the unique `ticket_id` insert below is the real arbiter. */
  getTicketModificationByTicketId(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketModification.findUnique({
      where: { ticketId },
      select: { id: true },
    });
  }

  createTicketModification(
    data: Prisma.TicketModificationUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketModification.create({ data });
  }

  getSeatsInRoom(
    roomId: string,
    seatIds: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seat.findMany({
      where: { roomId, id: { in: seatIds } },
      select: { id: true, seatTypeId: true },
    });
  }

  getBlockingReservations(
    showtimeId: string,
    seatIds: string[],
    excludeBookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
        bookingId: { not: excludeBookingId },
      },
      select: { seatId: true },
    });
  }

  deleteBookingSeats(bookingId: string, client: DatabaseClient = this.prisma) {
    return client.bookingSeat.deleteMany({ where: { bookingId } });
  }

  createBookingSeats(
    data: Prisma.BookingSeatCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.bookingSeat.createMany({ data });
  }

  /**
   * The charge that settled this booking — `settledPaymentId` first (written
   * atomically with the `pending → paid` flip). Without it, exactly ONE
   * successful charge is provably the settler; several successes leave the
   * winner unknowable and the lookup reports `resolved: false` for the
   * caller to fail closed on. Never "latest by createdAt" and never earliest
   * by timestamp: a late duplicate charge is successful too, but it is the
   * refund target, not the payment the customer must be made whole against.
   */
  async getBookingSettlementPayment(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    const booking = await client.booking.findUnique({
      where: { id: bookingId },
      select: { settledPaymentId: true },
    });
    const successful = await client.payment.findMany({
      where: { bookingId, kind: 'booking', status: 'success' },
      select: { id: true, method: true },
    });
    return resolveSettlementIdentity(
      booking?.settledPaymentId ?? null,
      successful,
    );
  }

  createRefund(
    data: Prisma.RefundUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refund.create({ data });
  }

  deleteSeatReservations(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.deleteMany({ where: { bookingId } });
  }

  createSeatReservations(
    data: Prisma.SeatReservationCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    // Insert order IS lock order — see `inSeatLockOrder`.
    return client.seatReservation.createMany({ data: inSeatLockOrder(data) });
  }

  updateBooking(
    bookingId: string,
    data: Prisma.BookingUncheckedUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.update({ where: { id: bookingId }, data });
  }

  // ── Admin surface ─────────────────────────────────────────────────────

  getAdminTickets(params: {
    where: Prisma.TicketWhereInput;
    skip: number;
    take: number;
    sort?: AdminTicketSortField;
    dir?: SortOrder;
  }) {
    return this.prisma.ticket.findMany({
      where: params.where,
      include: ADMIN_TICKET_LIST_INCLUDE,
      orderBy: this.buildAdminTicketOrderBy(params.sort, params.dir),
      skip: params.skip,
      take: params.take,
    });
  }

  /** `showtimeDate` walks `booking.showtime` — both to-one relations. */
  private buildAdminTicketOrderBy(
    sort: AdminTicketSortField | undefined,
    dir: SortOrder = 'desc',
  ): Prisma.TicketOrderByWithRelationInput[] {
    // No `sort` means the historical default — `dir` alone must not flip it.
    const primary: Prisma.TicketOrderByWithRelationInput[] =
      sort === undefined
        ? [{ issuedAt: 'desc' }]
        : sort === 'status'
          ? [{ status: dir }]
          : sort === 'showtimeDate'
            ? [
                { booking: { showtime: { date: dir } } },
                { booking: { showtime: { startTime: dir } } },
              ]
            : [{ issuedAt: dir }];

    const tiebreak: Prisma.TicketOrderByWithRelationInput[] = primary.some(
      (entry) => 'issuedAt' in entry,
    )
      ? [{ id: 'desc' }]
      : [{ issuedAt: 'desc' }, { id: 'desc' }];
    return [...primary, ...tiebreak];
  }

  countAdminTickets(where: Prisma.TicketWhereInput) {
    return this.prisma.ticket.count({ where });
  }

  /** Staff cancel preamble: entitlement state + booking money fields only. */
  getTicketForAdminCancel(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        status: true,
        revokedAt: true,
        ownerId: true,
        bookingId: true,
        booking: { select: { status: true, totalPrice: true } },
      },
    });
  }

  /** Admin detail — owner + booking core + transfers; `qrToken` is never read. */
  getAdminTicketDetail(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: ADMIN_TICKET_DETAIL_INCLUDE,
    });
  }
}
