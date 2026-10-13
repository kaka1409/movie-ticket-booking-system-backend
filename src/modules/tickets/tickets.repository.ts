import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import {
  TICKET_DETAIL_INCLUDE,
  TICKET_SUMMARY_INCLUDE,
} from './mappers/ticket.mapper';

/**
 * Ticket reads. One deliberate split: list/detail queries live here, writes
 * stay in the services next to the transaction that owns them — a transfer
 * mutates ticket + transfer rows atomically, and burying half of that in a
 * repository method would hide the transaction boundary.
 *
 * Upcoming/past partitioning happens in the service, not SQL: "showtime end"
 * is `date` + `endTime` (a DATE plus a TIME), which Prisma cannot compare to
 * "now" in a where clause. Per-owner ticket counts are tiny, so one indexed
 * query (`@@index([ownerId, status])`) plus an in-memory split is both correct
 * and fast — no raw SQL, no fragile time math in the query layer.
 */
@Injectable()
export class TicketsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** All of one owner's tickets with enough shape for summary mapping. */
  getTicketsByOwnerId(ownerId: string) {
    return this.prisma.ticket.findMany({
      where: { ownerId },
      include: TICKET_SUMMARY_INCLUDE,
      orderBy: { issuedAt: 'desc' },
    });
  }

  /** Full detail tree for one ticket (booking + pending transfer). */
  getTicketDetail(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: TICKET_DETAIL_INCLUDE,
    });
  }

  /** Mutation guard shape: ticket + booking totals + showtime clock. */
  getTicketForMutation(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        booking: {
          include: {
            showtime: true,
            seats: { select: { seatId: true } },
          },
        },
        transfers: {
          where: { status: 'pending' },
          select: { id: true },
        },
      },
    });
  }
}
