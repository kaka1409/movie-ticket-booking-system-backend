import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository';
import { NOTIFICATION_PUBLISHER } from './notification-publisher';
import type { NotificationPublisher } from './notification-publisher';
import { notificationResponseSchema } from './schemas/notification.response.schema';
import type { NotificationResponse } from './schemas/notification.response.schema';
import { GetNotificationsDto } from './dto/get-notifications.dto';
import * as templates from './templates';
import type { NotificationContent } from './templates';
import type { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
    @Inject(NOTIFICATION_PUBLISHER)
    private readonly publisher: NotificationPublisher,
  ) {}

  async getNotifications(userId: string, query: GetNotificationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [rows, total, unreadCount] = await Promise.all([
      this.notificationsRepository.findManyByUserId(userId, page, limit),
      this.notificationsRepository.countByUserId(userId),
      this.notificationsRepository.countUnreadByUserId(userId),
    ]);

    return {
      items: rows.map((row) => notificationResponseSchema.parse(row)),
      pagination: {
        unreadCount,
        total,
        page,
        limit,
        hasNextPage: page * limit < total,
      },
    };
  }

  async markRead(userId: string, notificationId: string) {
    const notification =
      await this.notificationsRepository.findById(notificationId);

    if (!notification || notification.userId !== userId) {
      throw new NotFoundException('Notification not found');
    }

    if (!notification.isRead) {
      await this.notificationsRepository.markRead(notificationId);
    }

    return { id: notificationId, isRead: true };
  }

  async markAllRead(userId: string) {
    const result = await this.notificationsRepository.markAllRead(userId);
    return { updated: result.count };
  }

  // ── Producers — called after the owning transaction commits ──────────────

  async notifyPaymentSuccess(input: { userId: string; ticketId: string }) {
    await this.deliver(input.userId, async () =>
      templates.paymentSuccessNotice(
        input.ticketId,
        await this.resolveMovieTitle(input.ticketId),
      ),
    );
  }

  async notifyTransferReceived(input: {
    recipientId: string;
    senderId: string;
    ticketId: string;
  }) {
    await this.deliver(input.recipientId, async () => {
      const [senderName, movieTitle] = await Promise.all([
        this.resolveUserName(input.senderId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return templates.transferReceivedNotice(
        senderName,
        movieTitle,
        input.ticketId,
      );
    });
  }

  async notifyTransferAccepted(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [recipientName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return templates.transferAcceptedNotice(
        recipientName,
        movieTitle,
        input.ticketId,
      );
    });
  }

  async notifyTransferDeclined(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [recipientName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return templates.transferDeclinedNotice(
        recipientName,
        movieTitle,
        input.ticketId,
      );
    });
  }

  async notifyTransferCancelled(input: {
    recipientId: string;
    senderId: string;
    ticketId: string;
  }) {
    await this.deliver(input.recipientId, async () => {
      const [senderName, movieTitle] = await Promise.all([
        this.resolveUserName(input.senderId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return templates.transferCancelledNotice(
        senderName,
        movieTitle,
        input.ticketId,
      );
    });
  }

  async notifyTicketCancelled(input: { userId: string; ticketId: string }) {
    await this.deliver(input.userId, async () =>
      templates.ticketCancelledNotice(
        await this.resolveMovieTitle(input.ticketId),
        input.ticketId,
      ),
    );
  }

  /**
   * Persist then push. Never throws: a notification failure must not roll back
   * the booking/payment/transfer transaction that produced it.
   */
  private async deliver(
    userId: string,
    build: () => Promise<NotificationContent>,
  ): Promise<void> {
    try {
      const content = await build();
      const row = await this.notificationsRepository.create({
        userId,
        type: content.type,
        title: content.title,
        message: content.message,
        href: content.href,
        actionLabel: content.actionLabel,
        meta: content.meta as Prisma.InputJsonValue | undefined,
      });
      this.publish(userId, notificationResponseSchema.parse(row));
    } catch (error) {
      this.logger.error(
        `Failed to create notification for user=${userId}: ${(error as Error).message}`,
      );
    }
  }

  private publish(userId: string, payload: NotificationResponse): void {
    try {
      this.publisher.emitToUser(userId, payload);
    } catch (error) {
      this.logger.warn(
        `Failed to publish notification for user=${userId}: ${(error as Error).message}`,
      );
    }
  }

  private async resolveUserName(userId: string): Promise<string> {
    const user = await this.notificationsRepository.findUserName(userId);
    return user?.fullname ?? templates.notificationText.unknownPerson;
  }

  private async resolveMovieTitle(ticketId: string): Promise<string> {
    const ticket =
      await this.notificationsRepository.findMovieTitleByTicketId(ticketId);
    return (
      ticket?.booking.showtime.movie.title ??
      templates.notificationText.unknownMovie
    );
  }
}
