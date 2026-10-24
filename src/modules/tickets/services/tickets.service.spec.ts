import { HttpStatus, NotFoundException } from '@nestjs/common';
import { TicketsService } from './tickets.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { getShowtimeEnd } from 'src/common/utils/showtime-time';
import { showtimeEndingInMinutes } from 'src/common/utils/showtime-fixture';

// ESM-only (@nestjs/config, @nestjs/schedule) and the generated Prisma client
// cannot load under jest — injected fakes only, so mock the modules away.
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
jest.mock('../../seats/services/seats.service', () => ({
  SeatsService: class SeatsService {},
}));

/** Showtime ending `minutesFromNow` from now (negative = already ended). */
function showtimeEndingIn(minutesFromNow: number) {
  return showtimeEndingInMinutes(minutesFromNow);
}

function harness(
  candidates: { id: string; showtime: ReturnType<typeof showtimeEndingIn> }[],
) {
  const expireCalls: string[][] = [];
  const closedCalls: string[][] = [];
  const repository = {
    getActiveTicketsUpTo: (): Promise<
      {
        id: string;
        booking: { showtime: ReturnType<typeof showtimeEndingIn> };
      }[]
    > =>
      Promise.resolve(
        candidates.map((candidate) => ({
          id: candidate.id,
          booking: { showtime: candidate.showtime },
        })),
      ),
    // The sweep owns one transaction boundary; the fake runs the callback with
    // a stand-in client — repository methods are fakes, so `tx` is opaque.
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
    expireTickets: (ids: string[]): Promise<{ count: number }> => {
      expireCalls.push(ids);
      return Promise.resolve({ count: ids.length });
    },
    expireOpenTransfersForTickets: (
      ids: string[],
    ): Promise<{ count: number }> => {
      closedCalls.push(ids);
      return Promise.resolve({ count: ids.length });
    },
  };

  const service = new TicketsService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    {} as unknown as import('../../seats/services/seats.service').SeatsService,
    {} as unknown as import('./ticket-qr.service').TicketQrService,
  );

  return { service, expireCalls, closedCalls };
}

describe('TicketsService.expireOverdueTickets', () => {
  it('expires only tickets whose showtime already ended', async () => {
    const ended = showtimeEndingIn(-60);
    const ongoing = showtimeEndingIn(60);
    const { service, expireCalls, closedCalls } = harness([
      { id: 't-ended', showtime: ended },
      { id: 't-ongoing', showtime: ongoing },
    ]);

    // Guard the fixture: the split must be decided by the showtime end, not by us.
    expect(getShowtimeEnd(ended).getTime()).toBeLessThan(Date.now());
    expect(getShowtimeEnd(ongoing).getTime()).toBeGreaterThan(Date.now());

    await service.expireOverdueTickets();

    expect(expireCalls).toEqual([['t-ended']]);
    // Same id set in the same pass — a ticket must never be `expired` while a
    // transfer still claims it.
    expect(closedCalls).toEqual([['t-ended']]);
  });

  it('writes nothing when no showtime has ended', async () => {
    const { service, expireCalls, closedCalls } = harness([
      { id: 't-ongoing', showtime: showtimeEndingIn(30) },
    ]);

    await service.expireOverdueTickets();

    expect(expireCalls).toHaveLength(0);
    expect(closedCalls).toHaveLength(0);
  });
});

/** Summary-row fixture — only the fields the listing path reads/shapes. */
function summaryRow({
  id,
  ownerId,
  status,
  endInMinutes,
  transfers = [],
}: {
  id: string;
  ownerId: string;
  status: string;
  endInMinutes: number;
  transfers?: unknown[];
}) {
  const showtime = showtimeEndingIn(endInMinutes);
  return {
    id,
    ownerId,
    status,
    issuedAt: new Date(),
    transfers,
    booking: {
      id: `b-${id}`,
      status: 'paid',
      totalPrice: 150000,
      showtime: {
        ...showtime,
        roomId: 'room-1',
        format: { name: '2D' },
        movie: { title: 'Test Movie', slug: 'test-movie', posterUrl: null },
        room: { name: 'Room 1', cinema: { name: 'PrimeSeat' } },
      },
      seats: [],
    },
  };
}

function listingHarness(rows: ReturnType<typeof summaryRow>[]) {
  const repository = {
    getTicketsByOwnerId: (ownerId: string): Promise<unknown[]> =>
      Promise.resolve(rows.filter((row) => row.ownerId === ownerId)),
    getTicketsForPast: (): Promise<unknown[]> => Promise.resolve(rows),
  };
  const seatsService = {
    loadSweetboxSegments: (): Promise<Map<string, never>> =>
      Promise.resolve(new Map<string, never>()),
  };
  const service = new TicketsService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    seatsService as unknown as import('../../seats/services/seats.service').SeatsService,
    {} as unknown as import('./ticket-qr.service').TicketQrService,
  );
  return { service };
}

describe('TicketsService ticket listing', () => {
  const acceptedTransfer = {
    id: 'tr-1',
    status: 'accepted',
    senderId: 'u-1',
    recipientId: 'u-2',
    sender: { fullname: 'Nguyen Van A' },
    recipient: { fullname: 'Nguyen Van B' },
  };

  it('files a transferred-away ticket under past, before its showtime ends', async () => {
    const mine = summaryRow({
      id: 't-mine',
      ownerId: 'u-1',
      status: 'active',
      endInMinutes: 120,
    });
    const sentAway = summaryRow({
      id: 't-sent',
      ownerId: 'u-2',
      status: 'active',
      endInMinutes: 120,
      transfers: [acceptedTransfer],
    });
    const { service } = listingHarness([mine, sentAway]);

    const upcoming = await service.getUpcomingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    // Upcoming is what I can still use — the ticket I gave away is not mine.
    expect(upcoming.items.map((item) => item.ticketId)).toEqual(['t-mine']);
    expect(past.items.map((item) => item.ticketId)).toEqual(['t-sent']);
    expect(past.items[0].transfer).toEqual({
      direction: 'sent',
      counterpartyName: 'Nguyen Van B',
    });
  });

  it('keeps a received ticket upcoming as long as it is usable', async () => {
    const received = summaryRow({
      id: 't-received',
      ownerId: 'u-2',
      status: 'active',
      endInMinutes: 120,
      transfers: [
        {
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          sender: { fullname: 'Nguyen Van A' },
          recipient: { fullname: 'Nguyen Van B' },
        },
      ],
    });
    const { service } = listingHarness([received]);

    const upcoming = await service.getUpcomingTickets('u-2', 1, 20);
    const past = await service.getPastTickets('u-2', 1, 20);

    expect(upcoming.items.map((item) => item.ticketId)).toEqual(['t-received']);
    expect(past.items).toHaveLength(0);
  });
});

describe('TicketsService mutation preambles', () => {
  /** The one row `getTicketForMutation` guards with, per case. */
  function ticketRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 't-1',
      ownerId: 'u-1',
      status: 'active',
      revokedAt: null,
      transfers: [] as { id: string }[],
      ...overrides,
    };
  }

  function preambleService(ticket: unknown) {
    return new TicketsService(
      {
        getTicketForMutation: () => Promise.resolve(ticket),
      } as unknown as import('../tickets.repository').TicketsRepository,
      {} as unknown as import('../../seats/services/seats.service').SeatsService,
      {} as unknown as import('./ticket-qr.service').TicketQrService,
    );
  }

  async function rejectionOf(run: () => Promise<unknown>) {
    try {
      await run();
    } catch (error: unknown) {
      return error;
    }
    throw new Error('expected the call to reject');
  }

  it('hands an ownership-only guard a ticket a pending transfer revoked', async () => {
    const revoked = ticketRow({
      revokedAt: new Date(),
      transfers: [{ id: 'tr-1' }],
    });
    const ticket = await preambleService(revoked).requireOwnedTicket(
      't-1',
      'u-1',
    );

    expect(ticket.id).toBe('t-1');
  });

  it('keeps the active guard rejecting a revoked ticket', async () => {
    const service = preambleService(ticketRow({ revokedAt: new Date() }));

    const error = await rejectionOf(() =>
      service.requireActiveOwnedTicket('t-1', 'u-1'),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
  });

  it('reports the pending transfer instead of the revoke it caused', async () => {
    // Opening a transfer sets `revokedAt`, so checking the state first would
    // answer TICKET_NOT_ACTIVE and hide the actionable reason.
    const service = preambleService(
      ticketRow({ revokedAt: new Date(), transfers: [{ id: 'tr-1' }] }),
    );

    const error = await rejectionOf(() =>
      service.requireModifiableTicket('t-1', 'u-1'),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(
      ERROR_CODES.TICKET_TRANSFER_PENDING,
    );
    expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('still answers TICKET_NOT_ACTIVE for a refunded ticket', async () => {
    const service = preambleService(ticketRow({ status: 'refunded' }));

    const error = await rejectionOf(() =>
      service.requireModifiableTicket('t-1', 'u-1'),
    );

    expect((error as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
  });

  it('hides another user ticket behind the same 404 on every preamble', async () => {
    const service = preambleService(ticketRow({ ownerId: 'u-2' }));

    const guards: (() => Promise<unknown>)[] = [
      () => service.requireOwnedTicket('t-1', 'u-1'),
      () => service.requireActiveOwnedTicket('t-1', 'u-1'),
      () => service.requireModifiableTicket('t-1', 'u-1'),
    ];
    for (const guard of guards) {
      await expect(guard()).rejects.toBeInstanceOf(NotFoundException);
    }
  });
});

describe('TicketsService.moveTicketOwnership', () => {
  function ownershipService(claimedCount: number) {
    const claims: {
      ticketId: string;
      senderId: string;
      recipientId: string;
      qrToken: string;
    }[] = [];
    const service = new TicketsService(
      {
        claimOwnership: (
          ticketId: string,
          senderId: string,
          recipientId: string,
          qrToken: string,
        ) => {
          claims.push({ ticketId, senderId, recipientId, qrToken });
          return Promise.resolve({ count: claimedCount });
        },
      } as unknown as import('../tickets.repository').TicketsRepository,
      {} as unknown as import('../../seats/services/seats.service').SeatsService,
      {
        mintQrToken: () => 'new-qr-token',
      } as unknown as import('./ticket-qr.service').TicketQrService,
    );
    return { service, claims };
  }

  it('rotates the credential and hands the ticket to the recipient', async () => {
    const { service, claims } = ownershipService(1);

    const qrToken = await service.moveTicketOwnership(
      't-1',
      'u-1',
      'u-2',
      {} as never,
    );

    // A fresh token per settlement: the sender's old credential may be
    // screenshotted, so it can never survive the hand-over.
    expect(qrToken).toBe('new-qr-token');
    expect(claims).toEqual([
      {
        ticketId: 't-1',
        senderId: 'u-1',
        recipientId: 'u-2',
        qrToken: 'new-qr-token',
      },
    ]);
  });

  it('answers null when the sender no longer owns an active ticket', async () => {
    const { service } = ownershipService(0);

    await expect(
      service.moveTicketOwnership('t-1', 'u-1', 'u-2', {} as never),
    ).resolves.toBeNull();
  });
});
