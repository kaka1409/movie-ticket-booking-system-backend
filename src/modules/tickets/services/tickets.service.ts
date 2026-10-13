import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type { Prisma } from 'src/generated/prisma/client';
import { SeatsService } from '../../seats/seats.service';
import { TicketsRepository } from '../tickets.repository';
import { TicketQrService } from './ticket-qr.service';
import { SeatSegmentRange } from 'src/common/utils/seat-label';
import {
  TicketDetail,
  TicketSummary,
  getShowtimeEnd,
  toTicketDetail,
  toTicketSummary,
} from '../mappers/ticket.mapper';

export interface TicketPage<T> {
  items: T[];
  pagination: {
    total: number;
    totalPages: number;
    page: number;
    limit: number;
    hasNextPage: boolean;
  };
}

/**
 * Ticket reads + issuance. A ticket is the entitlement half of a paid booking:
 * who holds it (`ownerId`, movable by transfer) is separate from who paid
 * (`booking.userId`, needed to route a refund) — the two must not be merged.
 */
@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TicketsRepository,
    private readonly seatsService: SeatsService,
    private readonly qrService: TicketQrService,
  ) {}

  /**
   * Mint the entitlement. Called from `PaymentsService` *inside* the pay
   * transaction — a paid booking without a ticket (or vice versa) must never
   * exist, so issuance shares the payment's atomicity instead of running
   * after the commit.
   */
  async issueTicketForPaidBooking(
    bookingId: string,
    ownerId: string,
    tx: Prisma.TransactionClient,
  ) {
    return tx.ticket.create({
      data: {
        bookingId,
        ownerId,
        qrToken: this.qrService.mintQrToken(),
        status: 'active',
      },
    });
  }

  /**
   * Upcoming = I hold it, it is usable, the show has not ended yet.
   * `booking.status = 'paid'` is load-bearing: a ticket row only exists after
   * pay success, but the filter keeps the endpoint honest if that invariant
   * is ever broken by a manual DB edit.
   */
  async getUpcomingTickets(
    ownerId: string,
    page: number,
    limit: number,
  ): Promise<TicketPage<TicketSummary>> {
    const rows = await this.repository.getTicketsByOwnerId(ownerId);
    const now = new Date();
    const upcoming = rows.filter(
      (ticket) =>
        ticket.status === 'active' &&
        ticket.booking.status === 'paid' &&
        getShowtimeEnd(ticket.booking.showtime).getTime() > now.getTime(),
    );
    return this.paginateTicketPage(
      await this.toSummaries(upcoming),
      page,
      limit,
    );
  }

  /** Past = revoked by me, consumed, or the show already ended. */
  async getPastTickets(
    ownerId: string,
    page: number,
    limit: number,
  ): Promise<TicketPage<TicketSummary>> {
    const rows = await this.repository.getTicketsByOwnerId(ownerId);
    const now = new Date();
    const past = rows.filter(
      (ticket) =>
        ticket.status !== 'active' ||
        getShowtimeEnd(ticket.booking.showtime).getTime() <= now.getTime(),
    );
    return this.paginateTicketPage(await this.toSummaries(past), page, limit);
  }

  /** Detail — ownership enforced, missing/foreign → 404 (never leaked). */
  async getTicketDetail(
    ticketId: string,
    ownerId: string,
  ): Promise<TicketDetail> {
    const ticket = await this.repository.getTicketDetail(ticketId);

    if (!ticket || ticket.ownerId !== ownerId) {
      throw new NotFoundException('Ticket not found');
    }

    // Seat labels need the SweetBox segment index — one shared implementation.
    const segments = await this.seatsService.loadSweetboxSegments(
      ticket.booking.showtime.roomId,
      ticket.booking.seats.map((row) => row.seat.rowLabel),
    );

    const detail = toTicketDetail(ticket, segments);
    // The signed scan payload needs the secret, so the pure mapper cannot
    // build it — attached here, where Nest has resolved the config.
    detail.qrCode = this.qrService.buildQrScanPayload(
      ticket.id,
      ticket.qrToken,
    );
    return detail;
  }

  /**
   * Mutation preamble shared by transfer/modify/cancel: the ticket exists,
   * I hold it, it is usable. Returns the guard row for further checks.
   */
  async requireActiveOwnedTicket(ticketId: string, ownerId: string) {
    const ticket = await this.repository.getTicketForMutation(ticketId);

    if (!ticket || ticket.ownerId !== ownerId) {
      throw new NotFoundException('Ticket not found');
    }
    if (ticket.status !== 'active' || ticket.revokedAt) {
      throw new AppException({
        code: ERROR_CODES.TICKET_NOT_ACTIVE,
        message: 'Ticket is not active',
        status: HttpStatus.CONFLICT,
      });
    }
    return ticket;
  }

  private async toSummaries(
    rows: Awaited<ReturnType<TicketsRepository['getTicketsByOwnerId']>>,
  ): Promise<TicketSummary[]> {
    // One segments lookup per room, not per ticket — rooms repeat across rows.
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
        // Always present — every row's room was indexed above — but default
        // defensively so a future refactor cannot crash the list.
        segmentsByRoom.get(ticket.booking.showtime.roomId) ??
          new Map<string, SeatSegmentRange>(),
      ),
    );
  }

  private paginateTicketPage<T>(
    items: T[],
    page: number,
    limit: number,
  ): TicketPage<T> {
    // In-memory: the repository returns one owner's tickets (tiny), already
    // partitioned by the caller — see the repository note on why SQL cannot
    // express "showtime end > now".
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
