import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { TRANSFER_PAYMENT_WINDOW_SECONDS } from 'src/common/constants/booking';
import { TicketTransferService } from './ticket-transfer.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — collaborators are injected fakes, so mock the modules away.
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
jest.mock('./tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
jest.mock('src/modules/notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));

/** Showtime starting `minutesFromNow` (the accept window closes 120 min before). */
function showtimeStartingIn(minutesFromNow: number) {
  return showtimeStartingInMinutes(minutesFromNow);
}

function ticketFixture() {
  return {
    id: 't-1',
    ownerId: 'u-1',
    status: 'active',
    revokedAt: null,
    booking: {
      id: 'b-1',
      totalPrice: { valueOf: () => 150000 },
      showtime: showtimeStartingIn(180),
    },
  };
}

/** One open transfer as `getTransferById` / `getOpenTransferByTicketId` returns it. */
function openTransfer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tr-1',
    ticketId: 't-1',
    senderId: 'u-1',
    recipientId: 'u-2',
    status: 'pending',
    paymentExpiresAt: null as Date | null,
    ticket: {
      id: 't-1',
      booking: { showtime: showtimeStartingIn(180) },
    },
    ...overrides,
  };
}

interface HarnessOptions {
  transfer?: ReturnType<typeof openTransfer> | null;
  createError?: Error;
  windowCount?: number;
  declineCount?: number;
  cancelCount?: number;
  expireCount?: number;
  /** What `getUserByIdOrEmail` resolves — `null` models a vanished user. */
  recipient?: { id: string; status: string } | null;
}

function harness(options: HarnessOptions = {}) {
  const revokedAtWrites: unknown[] = [];
  const windowWrites: { id: string; paymentExpiresAt: Date }[] = [];
  const expiredPayments: string[] = [];
  const cleared: string[] = [];
  const userLookups: unknown[] = [];

  const repository = {
    getOpenTransferByTicketId: () => Promise.resolve(options.transfer ?? null),
    getTransferById: () =>
      Promise.resolve(
        options.transfer === undefined ? openTransfer() : options.transfer,
      ),
    getUserByIdOrEmail: (where: unknown) => {
      userLookups.push(where);
      return Promise.resolve(
        options.recipient === undefined
          ? { id: 'u-2', status: 'active' }
          : options.recipient,
      );
    },
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn({}),
    createTransfer: (data: Record<string, unknown>) =>
      options.createError
        ? Promise.reject(options.createError)
        : Promise.resolve({
            id: 'tr-1',
            status: 'pending',
            recipientId: 'u-2',
            amount: data.amount,
            createdAt: new Date('2026-10-18T10:00:00Z'),
          }),
    updateTicket: (_ticketId: string, data: { revokedAt?: Date | null }) => {
      revokedAtWrites.push(data.revokedAt);
      return Promise.resolve({});
    },
    startTransferPaymentWindow: (id: string, paymentExpiresAt: Date) => {
      windowWrites.push({ id, paymentExpiresAt });
      return Promise.resolve({ count: options.windowCount ?? 1 });
    },
    declineTransfer: () =>
      Promise.resolve({ count: options.declineCount ?? 1 }),
    cancelTransfer: () => Promise.resolve({ count: options.cancelCount ?? 1 }),
    expireTransfer: () => Promise.resolve({ count: options.expireCount ?? 1 }),
    expirePendingPaymentsForTransfer: (id: string) => {
      expiredPayments.push(id);
      return Promise.resolve({ count: 1 });
    },
    clearTicketRevokeIfNoOpenTransfer: (ticketId: string) => {
      cleared.push(ticketId);
      return Promise.resolve({ count: 1 });
    },
  };
  const ticketsService = {
    requireOwnedTicket: () => Promise.resolve(ticketFixture()),
    requireModifiableTicket: () => Promise.resolve(ticketFixture()),
  };
  const notifications = {
    notifyTransferReceived: () => Promise.resolve(),
    notifyTransferAwaitingPayment: () => Promise.resolve(),
    notifyTransferCancelled: () => Promise.resolve(),
    notifyTransferDeclined: () => Promise.resolve(),
    notifyTransferExpired: () => Promise.resolve(),
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new TicketTransferService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    ticketsService as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
    redisLock as never,
  );

  return {
    service,
    revokedAtWrites,
    windowWrites,
    expiredPayments,
    cleared,
    userLookups,
  };
}

const dto = { recipientEmail: 'b@example.com' };

async function capture(promise: Promise<unknown>): Promise<AppException> {
  try {
    await promise;
  } catch (error: unknown) {
    return error as AppException;
  }
  throw new Error('expected the promise to reject');
}

describe('TicketTransferService.createTicketTransfer', () => {
  it('opens a whole-ticket offer at the booking total and revokes the QR', async () => {
    const { service, revokedAtWrites } = harness();

    const result = await service.createTicketTransfer('t-1', 'u-1', dto);

    expect(result).toEqual({
      id: 'tr-1',
      status: 'pending',
      recipientId: 'u-2',
      amount: 150000,
      createdAt: '2026-10-18T10:00:00.000Z',
    });
    expect(revokedAtWrites).toHaveLength(1);
    expect(revokedAtWrites[0]).toBeInstanceOf(Date);
  });

  it('answers a DB unique violation (lost race) like the pre-check', async () => {
    // What the partial unique index raises when two creates race — a real
    // Error carrying Prisma's P2002 code.
    const { service } = harness({
      createError: Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
      }),
    });

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', dto),
    );

    expect(error.code).toBe(ERROR_CODES.TICKET_TRANSFER_PENDING);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('rethrows unrelated transaction failures untouched', async () => {
    const boom = new Error('db down');
    const { service } = harness({ createError: boom });

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', dto),
    );

    expect(error).toBe(boom);
  });

  it('refuses a banned recipient instead of offering them the ticket', async () => {
    const { service, userLookups } = harness({
      recipient: { id: 'u-2', status: 'banned' },
    });

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', dto),
    );

    expect(error.code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
    // The lookup went out by email — the DTO transform already lowercased it.
    expect(userLookups).toEqual([{ email: 'b@example.com' }]);
  });

  it('asks the service preamble for a modifiable ticket (open deal wins over "not active")', async () => {
    const { service } = harness();
    const repository = (
      service as unknown as {
        ticketsService: { requireModifiableTicket: () => Promise<unknown> };
      }
    ).ticketsService;
    const spy = jest.spyOn(repository, 'requireModifiableTicket');

    await service.createTicketTransfer('t-1', 'u-1', dto);

    expect(spy).toHaveBeenCalledWith('t-1', 'u-1');
  });
});

describe('TicketTransferService.acceptTicketTransfer', () => {
  it('only opens a 15-minute payment window — ownership does not move yet', async () => {
    const { service, windowWrites, revokedAtWrites } = harness();

    const result = await service.acceptTicketTransfer('tr-1', 'u-2');

    expect(result).toEqual({ id: 'tr-1', status: 'awaiting_payment' });
    expect(windowWrites).toHaveLength(1);
    const deadline = windowWrites[0].paymentExpiresAt.getTime();
    expect(deadline - Date.now()).toBeGreaterThan(
      (TRANSFER_PAYMENT_WINDOW_SECONDS - 5) * 1000,
    );
    // The QR stays revoked: it is rotated at settlement, never at accept.
    expect(revokedAtWrites).toHaveLength(0);
  });

  it('refuses a second accept, or one that lost the race', async () => {
    const { service } = harness({ windowCount: 0 });

    const error = await capture(service.acceptTicketTransfer('tr-1', 'u-2'));

    expect(error.code).toBe(ERROR_CODES.TRANSFER_NOT_PENDING);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('refuses a transfer that is no longer pending', async () => {
    const { service } = harness({
      transfer: openTransfer({ status: 'awaiting_payment' }),
    });

    const error = await capture(service.acceptTicketTransfer('tr-1', 'u-2'));

    expect(error.code).toBe(ERROR_CODES.TRANSFER_NOT_PENDING);
  });

  it('refuses a viewer who is not the recipient', async () => {
    const { service } = harness();

    const error = await capture(service.acceptTicketTransfer('tr-1', 'u-9'));

    expect(error.code).toBe(ERROR_CODES.NOT_TRANSFER_RECIPIENT);
    expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
  });

  it('refuses when the recipient was banned after the offer was created', async () => {
    // The ban lands between create and accept: the offer is still pending, so
    // the accept path re-reads the user by id before opening the window.
    const { service, windowWrites, userLookups } = harness({
      recipient: { id: 'u-2', status: 'banned' },
    });

    const error = await capture(service.acceptTicketTransfer('tr-1', 'u-2'));

    expect(error.code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(windowWrites).toHaveLength(0);
    expect(userLookups).toEqual([{ id: 'u-2' }]);
  });

  it('re-checks the recipient by id on every accept', async () => {
    const { service, userLookups } = harness();

    await service.acceptTicketTransfer('tr-1', 'u-2');

    expect(userLookups).toEqual([{ id: 'u-2' }]);
  });

  it('refuses once the showtime cutoff passed', async () => {
    const { service } = harness({
      transfer: openTransfer({
        ticket: { id: 't-1', booking: { showtime: showtimeStartingIn(90) } },
      }),
    });

    const error = await capture(service.acceptTicketTransfer('tr-1', 'u-2'));

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
  });
});

describe('TicketTransferService.declineTicketTransfer', () => {
  it('closes the deal, kills the pending charge and re-arms the QR', async () => {
    const { service, expiredPayments, cleared } = harness({
      transfer: openTransfer({ status: 'awaiting_payment' }),
    });

    const result = await service.declineTicketTransfer('tr-1', 'u-2');

    expect(result).toEqual({ id: 'tr-1', status: 'declined' });
    expect(expiredPayments).toEqual(['tr-1']);
    expect(cleared).toEqual(['t-1']);
  });

  it('answers 409 when the row already closed', async () => {
    const { service } = harness({ declineCount: 0 });

    const error = await capture(service.declineTicketTransfer('tr-1', 'u-2'));

    expect(error.code).toBe(ERROR_CODES.TRANSFER_NOT_PENDING);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('refuses a viewer who is not the recipient', async () => {
    const { service } = harness();

    const error = await capture(service.declineTicketTransfer('tr-1', 'u-1'));

    expect(error.code).toBe(ERROR_CODES.NOT_TRANSFER_RECIPIENT);
  });
});

describe('TicketTransferService.cancelTicketTransfer', () => {
  it('withdraws a pending offer and re-arms the QR', async () => {
    const { service, expiredPayments, cleared } = harness({
      transfer: openTransfer(),
    });

    const result = await service.cancelTicketTransfer('t-1', 'u-1');

    expect(result).toEqual({ id: 'tr-1', status: 'cancelled' });
    expect(expiredPayments).toEqual(['tr-1']);
    expect(cleared).toEqual(['t-1']);
  });

  it('refuses while the recipient payment window is live', async () => {
    // The money is in flight: cancelling would race the capture and leave the
    // sender with a ticket nobody paid for.
    const { service } = harness({
      transfer: openTransfer({
        status: 'awaiting_payment',
        paymentExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
      }),
    });

    const error = await capture(service.cancelTicketTransfer('t-1', 'u-1'));

    expect(error.code).toBe(ERROR_CODES.TRANSFER_PAYMENT_IN_PROGRESS);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('allows withdrawing an awaiting_payment whose deadline already passed', async () => {
    const { service } = harness({
      transfer: openTransfer({
        status: 'awaiting_payment',
        paymentExpiresAt: new Date(Date.now() - 60 * 1000),
      }),
    });

    const result = await service.cancelTicketTransfer('t-1', 'u-1');

    expect(result.status).toBe('cancelled');
  });

  it('answers 409 when there is no open transfer', async () => {
    const { service } = harness({ transfer: null });

    const error = await capture(service.cancelTicketTransfer('t-1', 'u-1'));

    expect(error.code).toBe(ERROR_CODES.TRANSFER_NOT_PENDING);
  });

  it('refuses a sender that does not own the deal', async () => {
    const { service } = harness({
      transfer: openTransfer({ senderId: 'u-9' }),
    });

    const error = await capture(service.cancelTicketTransfer('t-1', 'u-1'));

    expect(error.code).toBe(ERROR_CODES.FORBIDDEN);
  });
});

function sweepHarness(open: unknown[], expireCount = 1) {
  const expired: { id: string; from: unknown }[] = [];
  const cleared: string[] = [];
  const closedCharge: string[] = [];
  const notified: unknown[] = [];

  const repository = {
    getOpenTransfers: (): Promise<unknown[]> => Promise.resolve(open),
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn({}),
    expireTransfer: (id: string, from: unknown): Promise<{ count: number }> => {
      expired.push({ id, from });
      return Promise.resolve({ count: expireCount });
    },
    expirePendingPaymentsForTransfer: (id: string) => {
      closedCharge.push(id);
      return Promise.resolve({ count: 1 });
    },
    clearTicketRevokeIfNoOpenTransfer: (
      ticketId: string,
    ): Promise<{ count: number }> => {
      cleared.push(ticketId);
      return Promise.resolve({ count: 1 });
    },
  };
  const notifications = {
    notifyTransferExpired: (input: unknown): Promise<void> => {
      notified.push(input);
      return Promise.resolve();
    },
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new TicketTransferService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    {} as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
    redisLock as never,
  );

  return { service, expired, cleared, closedCharge, notified };
}

function sweepRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tr-1',
    status: 'pending',
    senderId: 'u-1',
    recipientId: 'u-2',
    paymentExpiresAt: null as Date | null,
    ticket: {
      id: 'tk-1',
      booking: { showtime: showtimeStartingIn(30) },
    },
    ...overrides,
  };
}

describe('TicketTransferService.expireLapsedTransfers', () => {
  it('closes a pending offer whose accept window closed and re-arms the QR', async () => {
    // 30 min to showtime: the cutoff (2 h) passed 90 min ago.
    const { service, expired, cleared, closedCharge, notified } = sweepHarness([
      sweepRow(),
    ]);

    await service.expireLapsedTransfers();

    expect(expired).toEqual([{ id: 'tr-1', from: 'pending' }]);
    expect(closedCharge).toEqual(['tr-1']);
    expect(cleared).toEqual(['tk-1']);
    expect(notified).toEqual([
      { senderId: 'u-1', recipientId: 'u-2', ticketId: 'tk-1' },
    ]);
  });

  it('leaves a pending offer alone while the accept window is open', async () => {
    const { service, expired, cleared, notified } = sweepHarness([
      sweepRow({
        ticket: {
          id: 'tk-1',
          booking: { showtime: showtimeStartingIn(150) },
        },
      }),
    ]);

    await service.expireLapsedTransfers();

    expect(expired).toHaveLength(0);
    expect(cleared).toHaveLength(0);
    expect(notified).toHaveLength(0);
  });

  it('closes an awaiting_payment whose 15 minutes ran out', async () => {
    const { service, expired, closedCharge, cleared } = sweepHarness([
      sweepRow({
        status: 'awaiting_payment',
        paymentExpiresAt: new Date(Date.now() - 1000),
        // Still 3 h from showtime: the payment deadline is the only clock.
        ticket: {
          id: 'tk-1',
          booking: { showtime: showtimeStartingIn(180) },
        },
      }),
    ]);

    await service.expireLapsedTransfers();

    expect(expired).toEqual([{ id: 'tr-1', from: 'awaiting_payment' }]);
    expect(closedCharge).toEqual(['tr-1']);
    expect(cleared).toEqual(['tk-1']);
  });

  it('leaves an awaiting_payment whose window is still open', async () => {
    const { service, expired, cleared } = sweepHarness([
      sweepRow({
        status: 'awaiting_payment',
        paymentExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      }),
    ]);

    await service.expireLapsedTransfers();

    expect(expired).toHaveLength(0);
    expect(cleared).toHaveLength(0);
  });

  it('backs off when a concurrent accept/decline already settled the row', async () => {
    // The conditional write matched 0 rows: the decision won the race, so the
    // sweep must not touch the QR (it may belong to the new owner) and must not
    // notify anyone.
    const { service, cleared, notified } = sweepHarness([sweepRow()], 0);

    await service.expireLapsedTransfers();

    expect(cleared).toHaveLength(0);
    expect(notified).toHaveLength(0);
  });
});
