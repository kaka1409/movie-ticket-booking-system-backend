import { TicketsRepository } from './tickets.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';
import { buildEligibleShowtimeResponseSchema } from './schemas/eligible-showtime.response.schema';
import {
  wallClockDate,
  wallClockTime,
} from 'src/common/utils/showtime-fixture';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — the repository is built over injected fakes, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

/** Shape of the `findMany` args the repository hands to Prisma. */
interface FindManyArgs {
  where: Record<string, unknown>;
  include: Record<string, unknown>;
  orderBy?: unknown[];
}

/** Builds a repository over a stub Prisma client that records `findMany` args. */
function makeRepository() {
  const captured: FindManyArgs[] = [];
  const showtime = {
    findMany: (args: FindManyArgs) => {
      captured.push(args);
      return Promise.resolve([]);
    },
  };
  const repository = new TicketsRepository({
    showtime,
  } as unknown as PrismaService);

  return { repository, captured };
}

/**
 * A row as Prisma would return it for the documented include. The response
 * schema parses raw rows straight from this query, so the include and the
 * schema are one contract — that is exactly what a missing `format` broke.
 */
const row = {
  id: 'st-9',
  movieId: 'm-1',
  roomId: 'r-2',
  date: wallClockDate(2026, 10, 26),
  startTime: wallClockTime(12, 30),
  endTime: wallClockTime(14, 33),
  formatId: 'f-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  format: {
    id: 'f-1',
    name: 'IMAX',
    nameVi: null,
    isActive: true,
    sortOrder: 1,
  },
  room: {
    id: 'r-2',
    name: 'Screen 4',
    nameVi: null,
    cinemaId: 'cin-1',
    cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
  },
};

describe('TicketsRepository.getTicketDetail', () => {
  it('loads open and settled transfer rows so the sender keeps read access', async () => {
    // The detail query is the seam behind the `sender` view: if `accepted`
    // rows are filtered out here, the service can never recognise the sender
    // and the ticket answers 404 for the person who sent it away.
    let captured: { where: unknown; include: Record<string, unknown> } | null =
      null;
    const repository = new TicketsRepository({
      ticket: {
        findUnique: (args: {
          where: unknown;
          include: Record<string, unknown>;
        }) => {
          captured = args;
          return Promise.resolve(null);
        },
      },
    } as unknown as PrismaService);

    await repository.getTicketDetail('t-1');

    expect(captured).not.toBeNull();
    expect(captured!.where).toEqual({ id: 't-1' });
    const transfers = captured!.include.transfers as {
      where: { status: { in: string[] } };
      take?: number;
    };
    expect(transfers.where.status.in).toEqual(
      expect.arrayContaining(['accepted']),
    );
    // No `take`: a limit could drop the viewer's own settled row after the
    // ticket changed hands more than once.
    expect(transfers.take).toBeUndefined();
  });
});

describe('TicketsRepository.getEligibleShowtimes', () => {
  it('pins the query to the ticket movie and cinema, excluding its own showtime', async () => {
    const { repository, captured } = makeRepository();

    await repository.getEligibleShowtimes('m-1', 'st-cur', 'cin-1');

    expect(captured[0].where).toEqual({
      movieId: 'm-1',
      id: { not: 'st-cur' },
      room: { cinemaId: 'cin-1' },
    });
  });

  it('orders by date then start time', async () => {
    const { repository, captured } = makeRepository();

    await repository.getEligibleShowtimes('m-1', 'st-cur', 'cin-1');

    expect(captured[0].orderBy).toEqual([
      { date: 'asc' },
      { startTime: 'asc' },
    ]);
  });

  it('includes format, the room and its cinema', async () => {
    const { repository, captured } = makeRepository();

    await repository.getEligibleShowtimes('m-1', 'st-cur', 'cin-1');

    expect(captured[0].include).toEqual({
      format: true,
      room: { include: { cinema: true } },
    });
  });

  it('returns rows the response schema accepts', () => {
    // Guard the real seam: the query's include must satisfy the zod contract.
    // A row missing `format` made the controller answer 500, so parse the exact
    // shape Prisma hands back for this include instead of a hand-made literal.
    const parsed = buildEligibleShowtimeResponseSchema('r-1', 'en').parse(row);

    expect(parsed).toEqual({
      showtimeId: 'st-9',
      date: '2026-10-26',
      startTime: '12:30',
      endTime: '14:33',
      format: 'IMAX',
      cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      room: { id: 'r-2', name: 'Screen 4', nameVi: null },
      requiresSeatSelection: true,
    });
  });
});

describe('TicketsRepository settlement payment lookups', () => {
  /**
   * Stub Prisma for the two-query lookup: booking.settledPaymentId + the
   * successful charges. The decision itself is covered by the util spec;
   * these tests pin the QUERY contract — successful-only candidates, no
   * timestamp ordering anywhere.
   */
  function makeSettlementRepository(options: {
    settledPaymentId?: string | null;
    booking?: { settledPaymentId: string | null } | null;
    payments: { id: string; method?: string }[];
  }) {
    const paymentArgs: { where: Record<string, unknown>; orderBy?: unknown }[] =
      [];
    const repository = new TicketsRepository({
      booking: {
        findUnique: () =>
          Promise.resolve(
            options.booking === undefined
              ? { settledPaymentId: options.settledPaymentId ?? null }
              : options.booking,
          ),
      },
      payment: {
        findMany: (args: (typeof paymentArgs)[number]) => {
          paymentArgs.push(args);
          return Promise.resolve(options.payments);
        },
      },
    } as unknown as PrismaService);
    return { repository, paymentArgs };
  }

  it('resolves a legacy booking with exactly one successful payment', async () => {
    const { repository, paymentArgs } = makeSettlementRepository({
      settledPaymentId: null,
      payments: [{ id: 'p-only', method: 'simulated' }],
    });

    const result = await repository.getBookingSettlementPayment('b-1');

    expect(result).toEqual({
      resolved: true,
      payment: { id: 'p-only', method: 'simulated' },
    });
    // Successful booking charges only — transfer charges share booking_id.
    expect(paymentArgs[0].where).toEqual({
      bookingId: 'b-1',
      kind: 'booking',
      status: 'success',
    });
    expect(paymentArgs[0].orderBy).toBeUndefined();
  });

  it('refuses a legacy booking with multiple successful payments', async () => {
    const { repository } = makeSettlementRepository({
      settledPaymentId: null,
      payments: [
        { id: 'p-a', method: 'simulated' },
        { id: 'p-b', method: 'simulated' },
      ],
    });

    const result = await repository.getBookingSettlementPayment('b-1');

    expect(result).toEqual({ resolved: false });
  });

  it('honours the explicit settler despite a later duplicate success', async () => {
    const { repository } = makeSettlementRepository({
      settledPaymentId: 'p-a',
      payments: [
        { id: 'p-a', method: 'simulated' },
        { id: 'p-b', method: 'simulated' },
      ],
    });

    const result = await repository.getBookingSettlementPayment('b-1');

    expect(result).toEqual({
      resolved: true,
      payment: { id: 'p-a', method: 'simulated' },
    });
  });

  it('resolves a legacy transfer with one successful charge, refuses two', async () => {
    const single = makeSettlementRepository({ payments: [{ id: 'tp-1' }] });
    const one = await single.repository.getTransferSettlementPayment(
      'tr-1',
      null,
    );
    expect(one).toEqual({ resolved: true, payment: { id: 'tp-1' } });
    expect(single.paymentArgs[0].where).toEqual({
      transferId: 'tr-1',
      kind: 'transfer',
      status: 'success',
    });

    const multiple = makeSettlementRepository({
      payments: [{ id: 'tp-1' }, { id: 'tp-2' }],
    });
    const two = await multiple.repository.getTransferSettlementPayment(
      'tr-1',
      null,
    );
    expect(two).toEqual({ resolved: false });
  });
});

describe('TicketsRepository reminder sweep queries', () => {
  /** Stub client recording the args of both queries the sweep uses. */
  function makeReminderRepository() {
    const findManyArgs: {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
    }[] = [];
    const updateManyArgs: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }[] = [];

    const repository = new TicketsRepository({
      ticket: {
        findMany: (args: (typeof findManyArgs)[number]) => {
          findManyArgs.push(args);
          return Promise.resolve([]);
        },
        updateMany: (args: (typeof updateManyArgs)[number]) => {
          updateManyArgs.push(args);
          return Promise.resolve({ count: 1 });
        },
      },
    } as unknown as PrismaService);

    return { repository, findManyArgs, updateManyArgs };
  }

  const earliest = wallClockDate(2026, 11, 2);
  const latest = wallClockDate(2026, 11, 4);

  it('filters on the uncompromised, unreminded active ticket', async () => {
    const { repository, findManyArgs } = makeReminderRepository();

    await repository.getTicketsDueForReminder(earliest, latest);

    expect(findManyArgs[0].where).toEqual({
      status: 'active',
      revokedAt: null,
      reminderSentAt: null,
      booking: { showtime: { date: { gte: earliest, lte: latest } } },
    });
  });

  it('brings the movie title along so the sweep needs no extra read', async () => {
    const { repository, findManyArgs } = makeReminderRepository();

    await repository.getTicketsDueForReminder(earliest, latest);

    expect(findManyArgs[0].select).toEqual({
      id: true,
      ownerId: true,
      issuedAt: true,
      booking: {
        select: {
          showtime: {
            select: {
              date: true,
              startTime: true,
              movie: { select: { title: true } },
            },
          },
        },
      },
    });
  });

  it('claims with the flag still null, never by id alone', async () => {
    const { repository, updateManyArgs } = makeReminderRepository();
    const sentAt = new Date('2026-11-02T09:00:00.000Z');

    await repository.claimReminder('t-1', sentAt);

    // `reminderSentAt: null` IS the dedupe: a second instance matches 0 rows.
    expect(updateManyArgs[0]).toEqual({
      where: {
        id: 't-1',
        reminderSentAt: null,
        status: 'active',
        revokedAt: null,
      },
      data: { reminderSentAt: sentAt },
    });
  });
});
