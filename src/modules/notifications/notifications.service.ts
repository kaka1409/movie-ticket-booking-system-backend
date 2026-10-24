import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository';
import { NOTIFICATION_PUBLISHER } from './constants';
import type { NotificationPublisher } from './interfaces/notification-publisher.interface';
import { makeNotificationResponseSchema } from './schemas/notification.response.schema';
import type { NotificationResponse } from './schemas/notification.response.schema';
import { GetNotificationsDto } from './dto/get-notifications.dto';
import type { NotificationParams } from './interfaces/notification-params.interface';
import type { NotificationCode } from './types/notification-code.type';
import { renderNotice } from './utils/templates.util';
import { DEFAULT_LOCALE } from 'src/common/utils/locale';
import type { Prisma } from 'src/generated/prisma/client';

/** What a producer hands `deliver`: the notice code plus its display data. */
interface NoticeDraft {
  code: NotificationCode;
  params: NotificationParams;
}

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
    // Rows store a code + params; the text is rendered in the requested locale
    // here, so one inbox can be read in English or Vietnamese.
    const schema = makeNotificationResponseSchema(query.lang ?? DEFAULT_LOCALE);

    const [rows, total, unreadCount] = await Promise.all([
      this.notificationsRepository.getByUserId(userId, page, limit),
      this.notificationsRepository.countByUserId(userId),
      this.notificationsRepository.countUnreadByUserId(userId),
    ]);

    return {
      items: rows.map((row) => schema.parse(row)),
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
      await this.notificationsRepository.getById(notificationId);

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
    await this.deliver(input.userId, async () => ({
      code: 'payment_success',
      params: {
        ticketId: input.ticketId,
        movieTitle: await this.resolveMovieTitle(input.ticketId),
      },
    }));
  }

  async notifyTransferReceived(input: {
    recipientId: string;
    senderId: string;
    ticketId: string;
  }) {
    await this.deliver(input.recipientId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.senderId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_received',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  /**
   * The recipient accepted: the offer is now a payment obligation. Fired when
   * the payment window opens, not when the ticket moves.
   */
  async notifyTransferAwaitingPayment(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_awaiting_payment',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  async notifyTransferAccepted(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_accepted',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  async notifyTransferDeclined(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_declined',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  async notifyTransferCancelled(input: {
    recipientId: string;
    senderId: string;
    ticketId: string;
  }) {
    await this.deliver(input.recipientId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.senderId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_cancelled',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  /**
   * System-driven event, no human actor: both parties get their own notice —
   * the sender still owns the ticket and needs the CTA, the recipient never
   * owned it.
   */
  async notifyTransferExpired(input: {
    senderId: string;
    recipientId: string;
    ticketId: string;
  }) {
    await this.deliver(input.senderId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.recipientId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_expired',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });

    await this.deliver(input.recipientId, async () => {
      const [personName, movieTitle] = await Promise.all([
        this.resolveUserName(input.senderId),
        this.resolveMovieTitle(input.ticketId),
      ]);
      return {
        code: 'transfer_offer_expired',
        params: { ticketId: input.ticketId, personName, movieTitle },
      };
    });
  }

  async notifyTicketCancelled(input: { userId: string; ticketId: string }) {
    await this.deliver(input.userId, async () => ({
      code: 'ticket_cancelled',
      params: {
        ticketId: input.ticketId,
        movieTitle: await this.resolveMovieTitle(input.ticketId),
      },
    }));
  }

  /**
   * Persist then push. The row keeps the code + params (the source of the wire
   * text) and the canonical English render, so an unreadable legacy code still
   * has something to show. The push payload is canonical English too: the server
   * has no locale for a socket, and the client re-reads the inbox after a push.
   *
   * Never throws: a notification failure must not roll back the
   * booking/payment/transfer transaction that produced it.
   */
  private async deliver(
    userId: string,
    build: () => Promise<NoticeDraft>,
  ): Promise<void> {
    try {
      const { code, params } = await build();
      const content = renderNotice(code, params, DEFAULT_LOCALE);

      const row = await this.notificationsRepository.create({
        userId,
        type: content.type,
        code,
        params: params as Prisma.InputJsonValue,
        title: content.title,
        message: content.message,
        href: content.href,
        actionLabel: content.actionLabel,
        meta: params.ticketId ? { ticketId: params.ticketId } : undefined,
      });

      this.publish(
        userId,
        makeNotificationResponseSchema(DEFAULT_LOCALE).parse(row),
      );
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

  /** Display name for a transfer notice — `undefined` lets the template fall back. */
  private async resolveUserName(userId: string): Promise<string | undefined> {
    const user = await this.notificationsRepository.getUserName(userId);
    return user?.fullname;
  }

  /** Movie title for the notice — `undefined` lets the template fall back. */
  private async resolveMovieTitle(
    ticketId: string,
  ): Promise<string | undefined> {
    const ticket =
      await this.notificationsRepository.getMovieTitleByTicketId(ticketId);
    return ticket?.booking.showtime.movie.title;
  }
}
