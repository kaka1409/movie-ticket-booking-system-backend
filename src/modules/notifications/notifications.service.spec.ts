import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsRepository } from './notifications.repository';
import type { NotificationPublisher } from './interfaces/notification-publisher.interface';
import type { NotificationResponse } from './schemas/notification.response.schema';

// PrismaService pulls the ESM-only pg adapter — mock it away (same trick as
// ticket-refund.service.spec); these tests never touch the DB.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

const createdAt = new Date('2026-10-17T08:00:00.000Z');

const makeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'n-1',
  userId: 'u-1',
  type: 'success',
  code: null,
  params: null,
  title: 'Payment successful',
  message: 'Your booking is confirmed.',
  href: '/tickets/t-1',
  actionLabel: 'View ticket',
  isRead: false,
  meta: { ticketId: 't-1' },
  createdAt,
  updatedAt: createdAt,
  ...overrides,
});

// Plain typed stubs (not jest.fn()): @types/jest types every bare mock as `any`,
// which trips the no-unsafe-* rules. Call logs are plain arrays instead.
function harness() {
  const state = {
    rows: [] as Record<string, unknown>[],
    total: 0,
    unread: 0,
    byId: null as Record<string, unknown> | null,
    userName: { fullname: 'Minh' } as { fullname: string } | null,
    movieTitle: {
      booking: { showtime: { movie: { title: 'Dune: Part Two' } } },
    } as { booking: { showtime: { movie: { title: string } } } } | null,
    bookingMovieTitle: {
      showtime: { movie: { title: 'Dune: Part Two' } },
    } as { showtime: { movie: { title: string } } } | null,
    markAllCount: 0,
    createThrows: false,
  };

  const createCalls: Record<string, unknown>[] = [];
  const createClients: unknown[] = [];
  const markReadCalls: string[] = [];
  const findManyArgs: [string, number, number][] = [];
  const publisherCalls: { userId: string; payload: NotificationResponse }[] =
    [];

  const repository = {
    getByUserId: (
      userId: string,
      page: number,
      limit: number,
    ): Promise<Record<string, unknown>[]> => {
      findManyArgs.push([userId, page, limit]);
      return Promise.resolve(state.rows);
    },
    countByUserId: (): Promise<number> => Promise.resolve(state.total),
    countUnreadByUserId: (): Promise<number> => Promise.resolve(state.unread),
    getById: (): Promise<Record<string, unknown> | null> =>
      Promise.resolve(state.byId),
    create: (
      data: Record<string, unknown>,
      client?: unknown,
    ): Promise<Record<string, unknown>> => {
      createCalls.push(data);
      createClients.push(client);
      if (state.createThrows) return Promise.reject(new Error('db down'));
      return Promise.resolve(makeRow(data));
    },
    markRead: (id: string): Promise<null> => {
      markReadCalls.push(id);
      return Promise.resolve(null);
    },
    markAllRead: (): Promise<{ count: number }> =>
      Promise.resolve({ count: state.markAllCount }),
    getUserName: (): Promise<{ fullname: string } | null> =>
      Promise.resolve(state.userName),
    getMovieTitleByTicketId: (): Promise<{
      booking: { showtime: { movie: { title: string } } };
    } | null> => Promise.resolve(state.movieTitle),
    getMovieTitleByBookingId: (): Promise<{
      showtime: { movie: { title: string } };
    } | null> => Promise.resolve(state.bookingMovieTitle),
  };

  const publisher: NotificationPublisher = {
    emitToUser: (userId, payload) => {
      publisherCalls.push({ userId, payload });
    },
  };

  const service = new NotificationsService(
    repository as unknown as NotificationsRepository,
    publisher,
  );

  return {
    service,
    state,
    createCalls,
    createClients,
    markReadCalls,
    findManyArgs,
    publisherCalls,
  };
}

describe('NotificationsService', () => {
  describe('getNotifications', () => {
    it('maps rows and reports pagination + unread count', async () => {
      const { service, state } = harness();
      state.rows = [makeRow()];
      state.total = 21;
      state.unread = 5;

      const result = await service.getNotifications('u-1', {
        page: 1,
        limit: 20,
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toMatchObject({
        id: 'n-1',
        createdAt: createdAt.toISOString(),
      });
      expect(result.pagination).toEqual({
        unreadCount: 5,
        total: 21,
        page: 1,
        limit: 20,
        hasNextPage: true,
      });
    });

    it('defaults to page 1 / limit 20', async () => {
      const { service, findManyArgs } = harness();

      const result = await service.getNotifications('u-1', {});

      expect(findManyArgs).toEqual([['u-1', 1, 20]]);
      expect(result.pagination).toMatchObject({ page: 1, limit: 20 });
    });

    it('renders the rows in the requested locale', async () => {
      const { service, state } = harness();
      state.rows = [
        makeRow({
          code: 'payment_success',
          params: { ticketId: 't-1', movieTitle: 'Dune: Part Two' },
        }),
      ];

      const result = await service.getNotifications('u-1', { lang: 'vn' });

      expect(result.items[0]).toMatchObject({
        title: 'Thanh toán thành công',
        actionLabel: 'Xem vé',
      });
      expect(result.items[0].message).toContain('Dune: Part Two');
    });
  });

  describe('markRead', () => {
    it('throws 404 when the notification belongs to another user', async () => {
      const { service, state, markReadCalls } = harness();
      state.byId = makeRow({ userId: 'other' });

      await expect(service.markRead('u-1', 'n-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(markReadCalls).toHaveLength(0);
    });

    it('persists the read flag for the owner', async () => {
      const { service, state, markReadCalls } = harness();
      state.byId = makeRow();

      const result = await service.markRead('u-1', 'n-1');

      expect(markReadCalls).toEqual(['n-1']);
      expect(result).toEqual({ id: 'n-1', isRead: true });
    });

    it('skips the write when already read', async () => {
      const { service, state, markReadCalls } = harness();
      state.byId = makeRow({ isRead: true });

      await service.markRead('u-1', 'n-1');

      expect(markReadCalls).toHaveLength(0);
    });
  });

  it('markAllRead returns the updated count', async () => {
    const { service, state } = harness();
    state.markAllCount = 3;

    const result = await service.markAllRead('u-1');

    expect(result).toEqual({ updated: 3 });
  });

  describe('producers', () => {
    it('payment success writes with the transaction client and stays unpublished until commit', async () => {
      const { service, createCalls, createClients, publisherCalls } = harness();
      const client = { marker: 'client' };

      const notice = await service.notifyPaymentSuccessWithin(client as never, {
        userId: 'u-1',
        ticketId: 't-1',
      });

      expect(createCalls).toHaveLength(1);
      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'success',
        code: 'payment_success',
        params: { ticketId: 't-1', movieTitle: 'Dune: Part Two' },
        href: '/tickets/t-1',
      });
      expect(String(createCalls[0].message)).toContain('Dune: Part Two');
      // The insert (and the title lookup) must run on the caller's connection:
      // a ticket minted in the payment transaction is invisible otherwise.
      expect(createClients[0]).toBe(client);
      // Nothing is pushed before the business transaction commits.
      expect(publisherCalls).toHaveLength(0);

      service.publishDelivered([notice]);

      expect(publisherCalls).toHaveLength(1);
      expect(publisherCalls[0].userId).toBe('u-1');
      expect(publisherCalls[0].payload).toMatchObject({
        id: 'n-1',
        type: 'success',
      });
    });

    it('transfer received notifies the recipient with the sender name', async () => {
      const { service, createCalls, publisherCalls } = harness();

      await service.notifyTransferReceived({
        recipientId: 'u-2',
        senderId: 'u-1',
        ticketId: 't-1',
      });

      expect(createCalls[0]).toMatchObject({ userId: 'u-2', type: 'info' });
      expect(String(createCalls[0].message)).toContain('Minh');
      expect(publisherCalls[0].userId).toBe('u-2');
    });

    it('transfer settled writes both receipts in the transaction, then pushes both', async () => {
      const { service, createCalls, publisherCalls } = harness();

      const notices = await service.notifyTransferSettledWithin({} as never, {
        senderId: 'u-1',
        recipientId: 'u-2',
        ticketId: 't-1',
      });

      expect(createCalls).toHaveLength(2);
      // The sender lost ownership: the CTA must not point at the ticket.
      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'success',
        code: 'transfer_accepted',
        href: '/tickets',
        actionLabel: 'View my tickets',
      });
      // The recipient now owns it, and their money left.
      expect(createCalls[1]).toMatchObject({
        userId: 'u-2',
        type: 'success',
        code: 'transfer_payment_success',
        href: '/tickets/t-1',
      });
      expect(publisherCalls).toHaveLength(0);

      service.publishDelivered(notices);

      expect(publisherCalls.map((call) => call.userId)).toEqual(['u-1', 'u-2']);
    });

    it('transfer cancelled notifies the recipient without a dead ticket link', async () => {
      const { service, createCalls, publisherCalls } = harness();

      await service.notifyTransferCancelled({
        recipientId: 'u-2',
        senderId: 'u-1',
        ticketId: 't-1',
      });

      // The recipient never owned the ticket — nothing to open.
      expect(createCalls[0]).toMatchObject({
        userId: 'u-2',
        type: 'info',
        href: null,
        actionLabel: null,
      });
      expect(publisherCalls[0].userId).toBe('u-2');
    });

    it('transfer expired notifies both parties with their own framing', async () => {
      const { service, createCalls, publisherCalls } = harness();

      await service.notifyTransferExpired({
        senderId: 'u-1',
        recipientId: 'u-2',
        ticketId: 't-1',
      });

      // The sender keeps the ticket, so the CTA opens it; the recipient never
      // owned it, so it gets no dead link.
      expect(createCalls).toHaveLength(2);
      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'warning',
        code: 'transfer_expired',
        href: '/tickets/t-1',
      });
      expect(createCalls[1]).toMatchObject({
        userId: 'u-2',
        type: 'warning',
        code: 'transfer_offer_expired',
        href: null,
        actionLabel: null,
      });
      expect(publisherCalls.map((call) => call.userId)).toEqual(['u-1', 'u-2']);
    });

    it('falls back to placeholder text when the movie is missing', async () => {
      const { service, state, createCalls } = harness();
      state.movieTitle = null;

      await service.notifyTicketCancelledWithin({} as never, {
        userId: 'u-1',
        ticketId: 't-1',
      });

      expect(String(createCalls[0].message)).toContain('your movie');
    });

    it('payment failed resolves the movie from the booking, not a ticket', async () => {
      const { service, createCalls, publisherCalls } = harness();

      const notice = await service.notifyPaymentFailedWithin({} as never, {
        userId: 'u-1',
        bookingId: 'b-1',
      });

      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'error',
        code: 'payment_failed',
        href: null,
        actionLabel: null,
      });
      expect(String(createCalls[0].message)).toContain('Dune: Part Two');
      expect(publisherCalls).toHaveLength(0);

      service.publishDelivered([notice]);

      expect(publisherCalls[0].userId).toBe('u-1');
    });

    it('booking expired links to the movie so the user can rebook', async () => {
      const { service, createCalls } = harness();

      await service.notifyBookingExpiredWithin({} as never, {
        userId: 'u-1',
        movieTitle: 'Dune: Part Two',
        movieSlug: 'dune-part-two',
      });

      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'warning',
        code: 'booking_expired',
        href: '/movies/dune-part-two',
        actionLabel: 'Book again',
      });
    });

    it('ticket modified states the new time only when the showtime moved', async () => {
      const { service, createCalls } = harness();

      await service.notifyTicketModified({
        userId: 'u-1',
        ticketId: 't-1',
        showtimeStartAt: '2026-11-02T09:30:00.000Z',
      });
      await service.notifyTicketModified({ userId: 'u-1', ticketId: 't-1' });

      expect(createCalls[0]).toMatchObject({
        code: 'ticket_modified',
        href: '/tickets/t-1',
      });
      // 09:30Z is 16:30 in the cinema zone.
      expect(String(createCalls[0].message)).toContain('16:30');
      expect(String(createCalls[1].message)).toContain('seats');
    });

    it('showtime reminder carries the localized showtime', async () => {
      const { service, createCalls } = harness();

      await service.notifyShowtimeReminder({
        userId: 'u-1',
        ticketId: 't-1',
        movieTitle: 'Dune: Part Two',
        showtimeStartAt: '2026-11-02T09:30:00.000Z',
      });

      expect(createCalls[0]).toMatchObject({
        userId: 'u-1',
        type: 'info',
        code: 'showtime_reminder',
        href: '/tickets/t-1',
        meta: { ticketId: 't-1' },
      });
      expect(String(createCalls[0].message)).toContain('16:30');
    });

    it('moderation notices link to the movie in both directions', async () => {
      const { service, createCalls } = harness();

      await service.notifyReviewRemoved({
        userId: 'u-1',
        movieTitle: 'Dune: Part Two',
        movieSlug: 'dune-part-two',
      });
      await service.notifyReviewRestored({
        userId: 'u-1',
        movieTitle: 'Dune: Part Two',
        movieSlug: 'dune-part-two',
      });

      expect(createCalls[0]).toMatchObject({
        type: 'warning',
        code: 'review_removed',
        href: '/movies/dune-part-two',
      });
      expect(createCalls[1]).toMatchObject({
        type: 'success',
        code: 'review_restored',
        href: '/movies/dune-part-two',
      });
    });

    it('swallows persistence errors on a post-commit producer', async () => {
      const { service, state, publisherCalls } = harness();
      state.createThrows = true;

      await expect(
        service.notifyTransferReceived({
          recipientId: 'u-2',
          senderId: 'u-1',
          ticketId: 't-1',
        }),
      ).resolves.toBeUndefined();
      expect(publisherCalls).toHaveLength(0);
    });

    it('lets a failed in-transaction insert abort instead of hiding it', async () => {
      const { service, state, publisherCalls } = harness();
      state.createThrows = true;

      // Swallowing this would leave the caller committing a transaction that
      // PostgreSQL already aborted; the money path must roll back and retry.
      await expect(
        service.notifyTicketCancelledWithin({} as never, {
          userId: 'u-1',
          ticketId: 't-1',
        }),
      ).rejects.toThrow('db down');
      expect(publisherCalls).toHaveLength(0);
    });

    it('publishDelivered pushes each notice once and ignores empty slots', async () => {
      const { service, publisherCalls } = harness();
      const notice = await service.notifyBookingExpiredWithin({} as never, {
        userId: 'u-1',
        movieTitle: 'Dune: Part Two',
      });

      service.publishDelivered([notice, null, undefined]);

      expect(publisherCalls).toHaveLength(1);
      expect(publisherCalls[0].userId).toBe('u-1');
    });
  });
});
