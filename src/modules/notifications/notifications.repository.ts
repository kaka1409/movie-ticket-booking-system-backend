import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  getByUserId(userId: string, page: number, limit: number) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  countByUserId(userId: string) {
    return this.prisma.notification.count({ where: { userId } });
  }

  countUnreadByUserId(userId: string) {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  getById(id: string) {
    return this.prisma.notification.findUnique({ where: { id } });
  }

  create(data: Prisma.NotificationUncheckedCreateInput) {
    return this.prisma.notification.create({ data });
  }

  markRead(id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  /** Display-name lookup for transfer notifications (sender/recipient). */
  getUserName(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { fullname: true },
    });
  }

  /** Movie title of the ticket's booking — used to render notification text. */
  getMovieTitleByTicketId(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: {
        booking: {
          select: {
            showtime: { select: { movie: { select: { title: true } } } },
          },
        },
      },
    });
  }

  /**
   * Movie title behind a booking. A failed charge is the one notice with no
   * ticket to resolve from — the entitlement is only minted on success.
   */
  getMovieTitleByBookingId(bookingId: string) {
    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        showtime: { select: { movie: { select: { title: true } } } },
      },
    });
  }
}
