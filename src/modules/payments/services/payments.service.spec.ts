import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { PaymentsService } from './payments.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — collaborators are injected fakes, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('../../tickets/services/tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
jest.mock('../../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

/** Showtime starting `hoursOut` from now; negative = already started. */
function showtime(hoursOut = 3) {
  const { date, startTime } = showtimeStartingInMinutes(hoursOut * 60);
  return { date, startTime };
}

function pendingBooking(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b-1',
    userId: 'u-1',
    status: 'pending',
    totalPrice: 100000,
    showtime: showtime(),
    ...overrides,
  };
}

interface HarnessOptions {
  booking?: ReturnType<typeof pendingBooking>;
  /** Value returned by `getBookingById` after the first read (race outcome). */
  bookingAfterAttempt?: ReturnType<typeof pendingBooking>;
  claimCount?: number;
  settleCount?: number;
  settledRef?: string | null;
}

function harness(options: HarnessOptions = {}) {
  const initial = options.booking ?? pendingBooking();
  let reads = 0;

  const claimCalls: { data: Record<string, unknown> }[] = [];
  const settleCalls: unknown[] = [];
  const tickets: string[] = [];
  const notifications: string[] = [];
  const failedNotices: { userId: string; bookingId: string }[] = [];

  const repository = {
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
    getBookingById: () => {
      const value =
        reads === 0 ? initial : (options.bookingAfterAttempt ?? initial);
      reads++;
      return Promise.resolve(value);
    },
    getLatestPendingBookingPayment: () => Promise.resolve({ id: 'p-1' }),
    createPayment: () => Promise.resolve({ id: 'p-new' }),
    claimPendingPayment: (_id: string, data: Record<string, unknown>) => {
      claimCalls.push({ data });
      return Promise.resolve({ count: options.claimCount ?? 1 });
    },
    settlePendingBooking: (id: string, now: Date) => {
      settleCalls.push({ id, now });
      return Promise.resolve({ count: options.settleCount ?? 1 });
    },
    getLatestSuccessfulBookingPayment: () =>
      Promise.resolve({
        transactionRef:
          options.settledRef === undefined ? 'PS-SETTLED' : options.settledRef,
      }),
  };

  const ticketsService = {
    issueTicketForPaidBooking: (bookingId: string) => {
      tickets.push(bookingId);
      return Promise.resolve({ id: 't-1' });
    },
  };

  const notificationsService = {
    notifyPaymentSuccess: (payload: { userId: string; ticketId: string }) => {
      notifications.push(`${payload.userId}:${payload.ticketId}`);
      return Promise.resolve();
    },
    notifyPaymentFailed: (payload: { userId: string; bookingId: string }) => {
      failedNotices.push(payload);
      return Promise.resolve();
    },
  };

  const service = new PaymentsService(
    repository as never,
    ticketsService as never,
    notificationsService as never,
    { isEnabled: () => true } as never,
    { invalidateNamespaces: () => Promise.resolve() } as never,
  );
  jest
    .spyOn(
      (service as unknown as { logger: { log: () => void; warn: () => void } })
        .logger,
      'log',
    )
    .mockImplementation(() => undefined);
  jest
    .spyOn(
      (service as unknown as { logger: { log: () => void; warn: () => void } })
        .logger,
      'warn',
    )
    .mockImplementation(() => undefined);

  return {
    service,
    claimCalls,
    settleCalls,
    tickets,
    notifications,
    failedNotices,
    reads: () => reads,
  };
}

const pay = (service: PaymentsService) =>
  service.payBooking('u-1', 'b-1', 'momo');

describe('PaymentsService.payBooking — single settle (F2/F4/F7a)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('settles once, mints one ticket and notifies', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1); // success branch
    const h = harness();

    const result = await pay(h.service);

    expect(result.status).toBe('success');
    expect(result.transactionRef).toMatch(/^PS-/);
    expect(h.claimCalls[0].data).toMatchObject({ status: 'success' });
    expect(h.settleCalls).toHaveLength(1);
    expect(h.tickets).toEqual(['b-1']);
    expect(h.notifications).toEqual(['u-1:t-1']);
  });

  it('clears expiresAt while settling (F2)', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const h = harness();
    const repo = (
      h.service as unknown as {
        paymentsRepository: Record<string, jest.Mock>;
      }
    ).paymentsRepository;
    const settle = jest.spyOn(repo, 'settlePendingBooking');

    await pay(h.service);

    // The window is compared in SQL inside the repository, so the service only
    // supplies `now`; the update payload (paid + expiresAt: null) lives there.
    expect(settle).toHaveBeenCalledWith(
      'b-1',
      expect.any(Date),
      expect.anything(),
    );
  });

  it('replays the settled result when another request paid first', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const h = harness({
      settleCount: 0,
      bookingAfterAttempt: pendingBooking({ status: 'paid' }),
      settledRef: 'PS-FIRST',
    });

    const result = await pay(h.service);

    expect(result).toEqual({
      status: 'success',
      transactionRef: 'PS-FIRST',
      reason: null,
    });
    expect(h.tickets).toEqual([]);
    expect(h.notifications).toEqual([]);
  });

  it('reports an expired window when the settle guard refuses', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const h = harness({ settleCount: 0 });

    await expect(pay(h.service)).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.BOOKING_EXPIRED,
    });
    expect(h.tickets).toEqual([]);
  });

  it('replays without a new transaction when the booking is already paid', async () => {
    const h = harness({ booking: pendingBooking({ status: 'paid' }) });

    const result = await pay(h.service);

    expect(result.status).toBe('success');
    expect(h.claimCalls).toEqual([]);
    expect(h.settleCalls).toEqual([]);
  });

  it('refuses to sell once the showtime has started (F3)', async () => {
    const h = harness({ booking: pendingBooking({ showtime: showtime(-1) }) });

    await expect(pay(h.service)).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });
    expect(h.claimCalls).toEqual([]);
  });

  it('records a failed attempt without touching the booking', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.9); // failure branch
    const h = harness();

    const result = await pay(h.service);

    expect(result.status).toBe('failed');
    expect(result.reason).toBeTruthy();
    expect(h.claimCalls[0].data).toMatchObject({
      status: 'failed',
      transactionRef: null,
    });
    expect(h.settleCalls).toEqual([]);
    expect(h.notifications).toEqual([]);
    // The user must learn the money did not move before the hold expires.
    expect(h.failedNotices).toEqual([{ userId: 'u-1', bookingId: 'b-1' }]);
  });

  it('retries once when a concurrent attempt owns the row', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const repository = {
      withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
        fn({}),
      getBookingById: () => Promise.resolve(pendingBooking()),
      getLatestPendingBookingPayment: () => Promise.resolve({ id: 'p-1' }),
      createPayment: () => Promise.resolve({ id: 'p-2' }),
      claimPendingPayment: jest
        .fn()
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 1 }),
      settlePendingBooking: jest.fn().mockResolvedValue({ count: 1 }),
      getLatestSuccessfulBookingPayment: jest.fn(),
    };
    const service = new PaymentsService(
      repository as never,
      {
        issueTicketForPaidBooking: () => Promise.resolve({ id: 't-1' }),
      } as never,
      { notifyPaymentSuccess: () => Promise.resolve() } as never,
      { isEnabled: () => true } as never,
      { invalidateNamespaces: () => Promise.resolve() } as never,
    );
    jest
      .spyOn(
        (service as unknown as { logger: { log: () => void } }).logger,
        'log',
      )
      .mockImplementation(() => undefined);

    const result = await service.payBooking('u-1', 'b-1', 'momo');

    expect(result.status).toBe('success');
    expect(repository.claimPendingPayment).toHaveBeenCalledTimes(2);
  });

  it('returns 404 for a foreign booking', async () => {
    const h = harness({ booking: pendingBooking({ userId: 'u-2' }) });

    await expect(pay(h.service)).rejects.toMatchObject({ status: 404 });
  });
});
