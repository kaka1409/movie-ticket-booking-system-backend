import { TicketsService } from './tickets.service';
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
    findActiveTicketsUpTo: (): Promise<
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
    expirePendingTransfersForTickets: (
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
