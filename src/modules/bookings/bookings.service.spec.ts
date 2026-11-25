import { HttpStatus, NotFoundException } from '@nestjs/common';
import type { AppExceptionInit } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { BookingsService } from './bookings.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest â€” collaborators are injected fakes, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('../seats/services/seat-holds.service', () => ({
  SeatHoldsService: class SeatHoldsService {},
}));
jest.mock('../seats/services/seats.service', () => ({
  SeatsService: class SeatsService {},
}));
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));

interface ExpiryNotice {
  userId: string;
  movieTitle?: string;
  movieSlug?: string;
}

interface SweepOptions {
  candidates?: string[];
  /** `expireBookingIfPending` result per booking id. */
  flipCounts?: Record<string, number>;
}

function sweepHarness(options: SweepOptions = {}) {
  const calls: string[] = [];
  const expiredPayments: string[] = [];
  const deletedReservations: string[] = [];
  const notices: ExpiryNotice[] = [];
  const published: string[] = [];
  let transactions = 0;

  const repository = {
    getExpiredPendingBookingIds: () =>
      Promise.resolve(
        (options.candidates ?? []).map((id) => ({
          id,
          userId: `user-of-${id}`,
          showtime: {
            movie: { title: 'Dune: Part Two', slug: 'dune-part-two' },
          },
        })),
      ),
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> => {
      transactions++;
      return fn({});
    },
    expireBookingIfPending: (bookingId: string) => {
      calls.push(`expire:${bookingId}`);
      return Promise.resolve({ count: options.flipCounts?.[bookingId] ?? 1 });
    },
    expirePendingPaymentsForBooking: (bookingId: string) => {
      expiredPayments.push(bookingId);
      return Promise.resolve({ count: 1 });
    },
    deleteReservationsForBooking: (bookingId: string) => {
      deletedReservations.push(bookingId);
      return Promise.resolve({ count: 1 });
    },
  };

  const notificationsService = {
    // Written inside the sweep transaction; the payload is pushed afterwards.
    notifyBookingExpiredWithin: (_tx: unknown, input: ExpiryNotice) => {
      notices.push(input);
      return Promise.resolve({ userId: input.userId, payload: {} });
    },
    publishDelivered: (batch: { userId: string }[]) => {
      published.push(...batch.map((notice) => notice.userId));
    },
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new BookingsService(
    repository as never,
    {} as never,
    {} as never,
    { assertComplete: () => Promise.resolve() } as never,
    notificationsService as never,
    {} as never,
    redisLock as never,
  );

  return {
    service,
    calls,
    expiredPayments,
    deletedReservations,
    notices,
    published,
    transactions: () => transactions,
    log: jest
      .spyOn(
        (service as unknown as { logger: { log: () => void } }).logger,
        'log',
      )
      .mockImplementation(() => undefined),
  };
}

interface ReplaceOptions {
  flipCount: number;
  status: 'paid' | 'expired';
}

function replaceHarness(options: ReplaceOptions) {
  const deletedReservations: string[] = [];
  const expiredPayments: string[] = [];

  const repository = {
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn({}),
    getOwnPendingBooking: () => Promise.resolve({ id: 'b-old' }),
    expireBookingIfPending: () => Promise.resolve({ count: options.flipCount }),
    getBookingStatus: () => Promise.resolve({ status: options.status }),
    expirePendingPaymentsForBooking: (bookingId: string) => {
      expiredPayments.push(bookingId);
      return Promise.resolve({ count: 1 });
    },
    deleteReservationsForBooking: (bookingId: string) => {
      deletedReservations.push(bookingId);
      return Promise.resolve({ count: 1 });
    },
    getShowtime: () => Promise.resolve(null),
  };

  const seatHoldsService = {
    getSeatHoldOwners: () => Promise.resolve(new Map<string, string>()),
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new BookingsService(
    repository as never,
    seatHoldsService as never,
    {} as never,
    { assertComplete: () => Promise.resolve() } as never,
    {} as never,
    {} as never,
    redisLock as never,
  );

  return { service, deletedReservations, expiredPayments };
}

const createDto = { showtimeId: 'st-1', seatIds: ['seat-1'] };

describe('BookingsService.expireOverduePendingBookings (F1)', () => {
  it('frees seats only for the row it actually expired', async () => {
    const h = sweepHarness({ candidates: ['b-1'] });

    await h.service.expireOverduePendingBookings();

    expect(h.expiredPayments).toEqual(['b-1']);
    expect(h.deletedReservations).toEqual(['b-1']);
    expect(h.notices).toEqual([
      {
        userId: 'user-of-b-1',
        movieTitle: 'Dune: Part Two',
        movieSlug: 'dune-part-two',
      },
    ]);
    expect(h.published).toEqual(['user-of-b-1']);
    expect(h.log).toHaveBeenCalledWith('cleanup: 1 expired bookings');
  });

  it('never touches a booking that was paid in the race (count 0)', async () => {
    const h = sweepHarness({ candidates: ['b-1'], flipCounts: { 'b-1': 0 } });

    await h.service.expireOverduePendingBookings();

    expect(h.calls).toEqual(['expire:b-1']);
    expect(h.expiredPayments).toEqual([]);
    expect(h.deletedReservations).toEqual([]);
    // A booking paid between the scan and the flip keeps its seats â€” telling the
    // owner it "expired" would be a lie about an order that was just paid.
    expect(h.notices).toEqual([]);
    expect(h.published).toEqual([]);
    expect(h.log).not.toHaveBeenCalled();
  });

  it('does no work when there is no candidate', async () => {
    const h = sweepHarness();

    await h.service.expireOverduePendingBookings();

    expect(h.transactions()).toBe(0);
  });

  it('keeps sweeping the remaining rows after a lost race', async () => {
    const h = sweepHarness({
      candidates: ['b-1', 'b-2', 'b-3'],
      flipCounts: { 'b-1': 1, 'b-2': 0, 'b-3': 1 },
    });

    await h.service.expireOverduePendingBookings();

    expect(h.deletedReservations).toEqual(['b-1', 'b-3']);
    expect(h.notices.map((notice) => notice.userId)).toEqual([
      'user-of-b-1',
      'user-of-b-3',
    ]);
    // One batch push after the loop: both rows were durable before any emit.
    expect(h.published).toEqual(['user-of-b-1', 'user-of-b-3']);
    expect(h.log).toHaveBeenCalledWith('cleanup: 2 expired bookings');
  });
});

describe('BookingsService.createBooking â€” own pending replacement (F1)', () => {
  it('refuses to replace a pending booking that was paid in the meantime', async () => {
    const h = replaceHarness({ flipCount: 0, status: 'paid' });

    await expect(
      h.service.createBooking('u-1', createDto as never),
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });

    expect(h.deletedReservations).toEqual([]);
    expect(h.expiredPayments).toEqual([]);
  });

  it('continues when the old booking was already expired by the sweep', async () => {
    const h = replaceHarness({ flipCount: 0, status: 'expired' });

    // Reaching the showtime lookup proves the replace branch did not abort.
    await expect(
      h.service.createBooking('u-1', createDto as never),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(h.deletedReservations).toEqual([]);
    expect(h.expiredPayments).toEqual([]);
  });
});
