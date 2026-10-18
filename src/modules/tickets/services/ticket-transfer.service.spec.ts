import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { TicketTransferService } from './ticket-transfer.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — collaborators are injected fakes, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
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
  const start = new Date(Date.now() + hoursOut * 3600_000);
  const date = new Date(start);
  date.setHours(0, 0, 0, 0);
  return {
    date,
    startTime: start,
    endTime: new Date(start.getTime() + 7200_000),
  };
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
