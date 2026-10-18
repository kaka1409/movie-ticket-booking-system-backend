import { TicketsService } from './services/tickets.service';
import { getShowtimeEnd } from 'src/common/utils/showtime-time';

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
jest.mock('../seats/services/seats.service', () => ({
  SeatsService: class SeatsService {},
}));

/** Showtime ending `minutesFromNow` from now (negative = already ended). */
function showtimeEndingIn(minutesFromNow: number) {
  const end = new Date(Date.now() + minutesFromNow * 60_000);
  const start = new Date(end.getTime() - 120 * 60_000);
  const date = new Date(start);
  date.setHours(0, 0, 0, 0);
  return { date, startTime: start, endTime: end };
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
    cancelPendingTransfersForTickets: (
      ids: string[],
    ): Promise<{ count: number }> => {
      closedCalls.push(ids);
      return Promise.resolve({ count: ids.length });
    },
  };

  const service = new TicketsService(
    repository as unknown as import('./tickets.repository').TicketsRepository,
    {} as unknown as import('../seats/services/seats.service').SeatsService,
    {} as unknown as import('./services/ticket-qr.service').TicketQrService,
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
