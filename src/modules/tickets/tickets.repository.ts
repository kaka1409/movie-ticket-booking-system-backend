import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import {
  TICKET_DETAIL_INCLUDE,
  TICKET_SUMMARY_INCLUDE,
} from './mappers/ticket.mapper';

/** Reads here, writes in services beside owning tx (transfer mutates ticket+transfer atomically — splitting would hide boundary). Upcoming/past split in-memory: DATE+TIME showtime-end uncomparable in Prisma where; per-owner sets tiny so one @@index([ownerId,status]) query + split, no raw SQL. */
@Injectable()
export class TicketsRepository {
  constructor(private readonly prisma: PrismaService) {}

  getTicketsByOwnerId(ownerId: string) {
    return this.prisma.ticket.findMany({
      where: { ownerId },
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
