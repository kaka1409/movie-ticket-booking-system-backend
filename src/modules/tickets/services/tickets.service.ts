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

/** Reads + issuance. Ticket = entitlement (ownerId, transferable) ≠ payer (booking.userId, refund route) — never merge. */
@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TicketsRepository,
    private readonly seatsService: SeatsService,
    private readonly qrService: TicketQrService,
  ) {}

  /** Mint inside pay tx — paid-without-ticket (or vice versa) must never exist. */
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

  /** Upcoming = mine + usable + show not ended. paid filter guards manual DB edits. */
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

  /** Mutation preamble: exists + mine + usable → guard row. */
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
