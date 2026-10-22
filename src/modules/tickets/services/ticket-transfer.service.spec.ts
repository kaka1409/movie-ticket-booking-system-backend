import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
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

/** Showtime starting `hoursOut` from now (must clear the 1 h mutation cutoff). */
function showtime(hoursOut = 3) {
  return showtimeStartingInMinutes(hoursOut * 60);
}

function ticketFixture() {
  return {
    id: 't-1',
    ownerId: 'u-1',
    status: 'active',
    revokedAt: null,
    booking: {
      id: 'b-1',
      showtime: showtime(),
      seats: [{ seatId: 'seat-1' }, { seatId: 'seat-2' }],
    },
  };
}

function createdTransfer() {
  return {
    id: 'tr-1',
    status: 'pending',
    recipientId: 'u-2',
    seats: [{ seatId: 'seat-1' }],
    transferSnacks: false,
    createdAt: new Date('2026-10-18T10:00:00Z'),
  };
}

function harness(options: { pending?: unknown; createError?: Error } = {}) {
  const revokedAtWrites: unknown[] = [];

  const repository = {
    findPendingTransferByTicketId: () =>
      Promise.resolve(options.pending ?? null),
    findUserByIdOrEmail: () => Promise.resolve({ id: 'u-2' }),
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
    createTransfer: () =>
      options.createError
        ? Promise.reject(options.createError)
        : Promise.resolve(createdTransfer()),
    updateTicket: (_ticketId: string, data: { revokedAt?: Date | null }) => {
      revokedAtWrites.push(data.revokedAt);
      return Promise.resolve({});
    },
  };
  const ticketsService = {
    requireActiveOwnedTicket: () => Promise.resolve(ticketFixture()),
  };
  const notifications = {
    notifyTransferReceived: () => Promise.resolve(),
  };

  const service = new TicketTransferService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    ticketsService as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
  );

  return { service, revokedAtWrites };
}

const dto = { recipientEmail: 'b@example.com', seatIds: ['seat-1'] };

/** Showtime starting `minutesFromNow` (the accept window closes 60 min before). */
function showtimeStartingIn(minutesFromNow: number) {
  const { date, startTime } = showtimeStartingInMinutes(minutesFromNow);
  return { date, startTime };
}

/** One open transfer as `findActivePendingTransfers` returns it. */
function openTransfer(id: string, minutesToStart: number) {
  return {
    id,
    senderId: 'u-1',
    recipientId: 'u-2',
    ticket: {
      id: `tk-${id}`,
      booking: { showtime: showtimeStartingIn(minutesToStart) },
    },
  };
}

function sweepHarness(open: ReturnType<typeof openTransfer>[], closedRows = 1) {
  const transitioned: string[] = [];
  const cleared: string[] = [];
  const notified: unknown[] = [];

  const repository = {
    findActivePendingTransfers: (): Promise<unknown[]> => Promise.resolve(open),
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
    expireTransfer: (id: string): Promise<{ count: number }> => {
      transitioned.push(id);
      return Promise.resolve({ count: closedRows });
    },
    clearTicketRevokeIfNoPendingTransfer: (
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

  const service = new TicketTransferService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    {} as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
  );

  return { service, transitioned, cleared, notified };
}

describe('TicketTransferService.expireLapsedTransfers', () => {
  it('closes a transfer whose accept window closed and re-arms the QR', async () => {
    const transfer = openTransfer('tr-1', 30); // window closed 30 min ago
    const { service, transitioned, cleared, notified } = sweepHarness([
      transfer,
    ]);

    await service.expireLapsedTransfers();

    expect(transitioned).toEqual(['tr-1']);
    expect(cleared).toEqual(['tk-tr-1']);
    expect(notified).toEqual([
      { senderId: 'u-1', recipientId: 'u-2', ticketId: 'tk-tr-1' },
    ]);
  });

  it('leaves a transfer alone while the accept window is still open', async () => {
    const { service, transitioned, cleared, notified } = sweepHarness([
      openTransfer('tr-1', 90),
    ]);

    await service.expireLapsedTransfers();

    expect(transitioned).toHaveLength(0);
    expect(cleared).toHaveLength(0);
    expect(notified).toHaveLength(0);
  });

  it('backs off when a concurrent accept/decline already settled the row', async () => {
    // The conditional write matched 0 rows: the decision won the race, so the
    // sweep must not touch the QR (it may belong to the new owner) and must not
    // notify anyone.
    const { service, cleared, notified } = sweepHarness(
      [openTransfer('tr-1', 10)],
      0,
    );

    await service.expireLapsedTransfers();

    expect(cleared).toHaveLength(0);
    expect(notified).toHaveLength(0);
  });
});

async function capture(promise: Promise<unknown>): Promise<AppException> {
  try {
    await promise;
  } catch (error: unknown) {
    return error as AppException;
  }
  throw new Error('expected the promise to reject');
}

describe('TicketTransferService.createTicketTransfer', () => {
  it('opens the transfer and revokes the QR', async () => {
    const { service, revokedAtWrites } = harness();

    const result = await service.createTicketTransfer('t-1', 'u-1', dto);

    expect(result.status).toBe('pending');
    expect(result.seatIds).toEqual(['seat-1']);
    expect(revokedAtWrites).toHaveLength(1);
    expect(revokedAtWrites[0]).toBeInstanceOf(Date);
  });

  it('rejects a ticket that already has a pending transfer', async () => {
    const { service, revokedAtWrites } = harness({ pending: { id: 'tr-old' } });

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', dto),
    );

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(revokedAtWrites).toHaveLength(0);
  });

  it('answers a DB unique violation (lost race) exactly like the pre-check', async () => {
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

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.getResponse()).toMatchObject({
      error: { message: 'This ticket already has a pending transfer' },
    });
  });

  it('rethrows unrelated transaction failures untouched', async () => {
    const boom = new Error('db down');
    const { service } = harness({ createError: boom });

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', dto),
    );

    expect(error).toBe(boom);
  });

  it('rejects seats that do not belong to the ticket', async () => {
    const { service } = harness();

    const error = await capture(
      service.createTicketTransfer('t-1', 'u-1', {
        ...dto,
        seatIds: ['seat-99'],
      }),
    );

    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });
});
