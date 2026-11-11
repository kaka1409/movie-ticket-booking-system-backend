import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository';
import { NOTIFICATION_PUBLISHER } from './constants';
import type { NotificationPublisher } from './interfaces/notification-publisher.interface';
import { makeNotificationResponseSchema } from './schemas/notification.response.schema';
import type { NotificationResponse } from './schemas/notification.response.schema';
import { GetNotificationsDto } from './dto/get-notifications.dto';
import type { NoticeDraft } from './interfaces/notice-draft.interface';
import type { DeliveredNotice } from './interfaces/delivered-notice.interface';
import type { NoticeBuilder } from './types/notice-builder.type';
import { renderNotice } from './utils/templates.util';
import { DEFAULT_LOCALE } from 'src/common/utils/locale';
import type { DatabaseClient } from 'src/common/types/database-client.type';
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

  // ── Producers ────────────────────────────────────────────────────────────
  //
  // Two flavours exist. A plain `notify*` writes the row and pushes it at once
  // (fire-and-forget, called after the owning transaction commits). A
  // `notify*Within` writes the row with the caller's transaction client and
  // returns it **unpublished**; the caller pushes it after commit through
  // `publishDelivered`. Only the money-critical notices use the atomic shape:
  // a lost payment/refund receipt is unrecoverable, while a lost "transfer
  // declined" costs one click.

  /**
   * Booking charge settled: the buyer's ticket exists, so the CTA can open it.
   * Called inside the settle transaction — the ticket was minted by it, which
   * is why the title lookup must reuse the same client.
   */
  async notifyPaymentSuccessWithin(
    client: DatabaseClient,
    input: { userId: string; ticketId: string },
  ): Promise<DeliveredNotice> {
    return this.deliverWithin(client, input.userId, (c) =>
      this.draftPaymentSuccess(input, c),
    );
  }

  /**
   * Money refused. Resolved from the booking: a declined attempt never mints a
   * ticket. Written with the decline itself, so a crash cannot record the
   * failure without telling the payer.
   */
  async notifyPaymentFailedWithin(
    client: DatabaseClient,
    input: { userId: string; bookingId: string },
  ): Promise<DeliveredNotice> {
    return this.deliverWithin(client, input.userId, (c) =>
      this.draftPaymentFailed(input, c),
    );
  }

  /** Transfer offer created: the recipient is asked to accept or decline. */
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

  /**
   * Both sides of a settled transfer, written inside the settle transaction
   * that moved the money and the ticket. The sender needs the CTA to their own
   * list (they no longer own the ticket, so a ticket href would 404); the
   * recipient's money left and the ticket is theirs now.
   */
  async notifyTransferSettledWithin(
    client: DatabaseClient,
    input: { senderId: string; recipientId: string; ticketId: string },
  ): Promise<DeliveredNotice[]> {
    const senderNotice = await this.deliverWithin(client, input.senderId, (c) =>
      this.draftTransferAccepted(input, c),
    );
    const recipientNotice = await this.deliverWithin(
      client,
      input.recipientId,
      (c) => this.draftTransferPaymentSuccess(input, c),
    );
    return [senderNotice, recipientNotice];
  }

  /** Recipient declined the offer; the sender keeps the ticket, deal is dead. */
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

  /** Sender withdrew the offer before payment; the recipient never owned it. */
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

  /**
   * Entitlement revoked with a refund queued (customer or staff cancel). The
   * refund row is the money decision; the notice ships with it.
   */
  async notifyTicketCancelledWithin(
    client: DatabaseClient,
    input: { userId: string; ticketId: string },
  ): Promise<DeliveredNotice> {
    return this.deliverWithin(client, input.userId, (c) =>
      this.draftTicketCancelled(input, c),
    );
  }

  /**
   * Expiry sweep: the caller already loaded the movie title with the candidate
   * rows, so it is passed in rather than re-read once per expired booking. The
   * row is written in the transaction that released the seats.
   */
  async notifyBookingExpiredWithin(
    client: DatabaseClient,
    input: { userId: string; movieTitle?: string; movieSlug?: string },
  ): Promise<DeliveredNotice> {
    return this.deliverWithin(client, input.userId, () => ({
      code: 'booking_expired',
      params: { movieTitle: input.movieTitle, movieSlug: input.movieSlug },
    }));
  }

  /** Admin cancel of an unpaid order: seats freed, nothing was ever charged. */
  async notifyBookingCancelled(input: {
    userId: string;
    movieTitle?: string;
    movieSlug?: string;
  }) {
    await this.deliver(input.userId, () => ({
      code: 'booking_cancelled',
      params: { movieTitle: input.movieTitle, movieSlug: input.movieSlug },
    }));
  }

  /** Post-purchase change: `showtimeStartAt` is absent for a seat-only swap. */
  async notifyTicketModified(input: {
    userId: string;
    ticketId: string;
    showtimeStartAt?: string;
  }) {
    await this.deliver(input.userId, async () => ({
      code: 'ticket_modified',
      params: {
        ticketId: input.ticketId,
        movieTitle: await this.resolveMovieTitle(input.ticketId),
        showtimeStartAt: input.showtimeStartAt,
      },
    }));
  }

  /** The reminder sweep already holds the title (one join for the whole tick). */
  async notifyShowtimeReminder(input: {
    userId: string;
    ticketId: string;
    movieTitle?: string;
    showtimeStartAt: string;
  }) {
    await this.deliver(input.userId, () => ({
      code: 'showtime_reminder',
      params: {
        ticketId: input.ticketId,
        movieTitle: input.movieTitle,
        showtimeStartAt: input.showtimeStartAt,
      },
    }));
  }

  /** Admin moderation removed the author's review (soft delete — restorable). */
  async notifyReviewRemoved(input: {
    userId: string;
    movieTitle?: string;
    movieSlug?: string;
  }) {
    await this.deliver(input.userId, () => ({
      code: 'review_removed',
      params: { movieTitle: input.movieTitle, movieSlug: input.movieSlug },
    }));
  }

  /** Moderation restored a soft-deleted review; the author gets their score back. */
  async notifyReviewRestored(input: {
    userId: string;
    movieTitle?: string;
    movieSlug?: string;
  }) {
    await this.deliver(input.userId, () => ({
      code: 'review_restored',
      params: { movieTitle: input.movieTitle, movieSlug: input.movieSlug },
    }));
  }

  /**
   * Write the row with the caller's client and hand the payload back — the
   * caller publishes after its transaction commits.
   *
   * Deliberately **not** caught: a failed statement aborts the whole PostgreSQL
   * transaction anyway, so swallowing the error would only hide the reason and
   * leave the caller committing a broken unit. The money transaction rolls back
   * and the provider retries the webhook (capture is idempotent by condition);
   * a permanently lost receipt cannot be retried at all. The added cost is one
   * INSERT per notice, with no business logic to fail.
   */
  async deliverWithin(
    client: DatabaseClient | undefined,
    userId: string,
    build: NoticeBuilder,
  ): Promise<DeliveredNotice> {
    const { code, params } = await build(client);
    const content = renderNotice(code, params, DEFAULT_LOCALE);

    const row = await this.notificationsRepository.create(
      {
        userId,
        type: content.type,
        code,
        params: params as Prisma.InputJsonValue,
        title: content.title,
        message: content.message,
        href: content.href,
        actionLabel: content.actionLabel,
        meta: params.ticketId ? { ticketId: params.ticketId } : undefined,
      },
      client,
    );

    return {
      userId,
      payload: makeNotificationResponseSchema(DEFAULT_LOCALE).parse(row),
    };
  }

  /**
   * Fan out notices whose rows committed with the business write. Push errors
   * are logged, never thrown: the inbox is already durable by now.
   */
  publishDelivered(
    notices: ReadonlyArray<DeliveredNotice | null | undefined>,
  ): void {
    for (const notice of notices) {
      if (notice) this.publish(notice.userId, notice.payload);
    }
  }

  /**
   * Persist then push, outside any transaction. The row keeps the code + params
   * (the source of the wire text) and the canonical English render, so an
   * unreadable legacy code still has something to show. The push payload is
   * canonical English too: the server has no locale for a socket, and the
   * client re-reads the inbox after a push.
   *
   * Never throws: a notification failure must not fail the request that
   * produced it.
   */
  private async deliver(userId: string, build: NoticeBuilder): Promise<void> {
    try {
      const notice = await this.deliverWithin(undefined, userId, build);
      this.publishDelivered([notice]);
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

  // ── Drafts (shared by the in-transaction and post-commit flavours) ────────

  private async draftPaymentSuccess(
    input: { userId: string; ticketId: string },
    client?: DatabaseClient,
  ): Promise<NoticeDraft> {
    return {
      code: 'payment_success',
      params: {
        ticketId: input.ticketId,
        movieTitle: await this.resolveMovieTitle(input.ticketId, client),
      },
    };
  }

  private async draftPaymentFailed(
    input: { userId: string; bookingId: string },
    client?: DatabaseClient,
  ): Promise<NoticeDraft> {
    return {
      code: 'payment_failed',
      params: {
        movieTitle: await this.resolveMovieTitleByBookingId(
          input.bookingId,
          client,
        ),
      },
    };
  }

  private async draftTransferAccepted(
    input: { senderId: string; recipientId: string; ticketId: string },
    client?: DatabaseClient,
  ): Promise<NoticeDraft> {
    const [personName, movieTitle] = await Promise.all([
      this.resolveUserName(input.recipientId, client),
      this.resolveMovieTitle(input.ticketId, client),
    ]);
    return {
      code: 'transfer_accepted',
      params: { ticketId: input.ticketId, personName, movieTitle },
    };
  }

  private async draftTransferPaymentSuccess(
    input: { senderId: string; recipientId: string; ticketId: string },
    client?: DatabaseClient,
  ): Promise<NoticeDraft> {
    const [personName, movieTitle] = await Promise.all([
      this.resolveUserName(input.senderId, client),
      this.resolveMovieTitle(input.ticketId, client),
    ]);
    return {
      code: 'transfer_payment_success',
      params: { ticketId: input.ticketId, personName, movieTitle },
    };
  }

  private async draftTicketCancelled(
    input: { userId: string; ticketId: string },
    client?: DatabaseClient,
  ): Promise<NoticeDraft> {
    return {
      code: 'ticket_cancelled',
      params: {
        ticketId: input.ticketId,
        movieTitle: await this.resolveMovieTitle(input.ticketId, client),
      },
    };
  }

  /** Display name for a transfer notice — `undefined` lets the template fall back. */
  private async resolveUserName(
    userId: string,
    client?: DatabaseClient,
  ): Promise<string | undefined> {
    const user = await this.notificationsRepository.getUserName(userId, client);
    return user?.fullname;
  }

  /** Movie title for the notice — `undefined` lets the template fall back. */
  private async resolveMovieTitle(
    ticketId: string,
    client?: DatabaseClient,
  ): Promise<string | undefined> {
    const ticket = await this.notificationsRepository.getMovieTitleByTicketId(
      ticketId,
      client,
    );
    return ticket?.booking.showtime.movie.title;
  }

  /** Same fallback as {@link resolveMovieTitle}, for a charge with no ticket yet. */
  private async resolveMovieTitleByBookingId(
    bookingId: string,
    client?: DatabaseClient,
  ): Promise<string | undefined> {
    const booking = await this.notificationsRepository.getMovieTitleByBookingId(
      bookingId,
      client,
    );
    return booking?.showtime.movie.title;
  }
}
