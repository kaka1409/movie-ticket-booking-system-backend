import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { TicketModifyService } from './ticket-modify.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — every collaborator is an injected fake, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('./tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
jest.mock('../../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

const STANDARD = 'type-standard';
const VIP = 'type-vip';

interface ShowtimeFixture {
  id: string;
  movieId: string;
  roomId: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  room: { cinemaId: string };
}

interface CurrentSeat {
  seatId: string;
  price: number;
  seat: { seatTypeId: string };
}

function showtime(overrides: Partial<ShowtimeFixture> = {}): ShowtimeFixture {
  return {
    id: 'st-cur',
    movieId: 'm-1',
    roomId: 'r-1',
    room: { cinemaId: 'cin-1' },
    ...showtimeStartingInMinutes(5 * 60),
    ...overrides,
  };
}

function bookedSeat(
  seatId: string,
  seatTypeId: string = STANDARD,
  price = 70_000,
): CurrentSeat {
  return { seatId, price, seat: { seatTypeId } };
}

/** A row as the repository returns it for the eligible-showtimes include. */
interface EligibleShowtimeRow {
  id: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  format: { name: string; nameVi: string | null };
  room: {
    id: string;
    name: string;
    nameVi: string | null;
    cinema: { id: string; name: string };
  };
}

interface HarnessOptions {
  currentShowtime?: Partial<ShowtimeFixture>;
  targetShowtime?: Partial<ShowtimeFixture> | null;
  currentSeats?: CurrentSeat[];
  roomSeats?: { id: string; seatTypeId: string }[];
  blockingSeatIds?: string[];
  existingModification?: { id: string } | null;
  eligibleShowtimes?: EligibleShowtimeRow[];
  sweetboxError?: AppException;
  auditInsertError?: Error;
}

function harness(options: HarnessOptions = {}) {
  const currentShowtime = showtime(options.currentShowtime);
  const currentSeats = options.currentSeats ?? [
    bookedSeat('s-1'),
    bookedSeat('s-2'),
  ];
  const roomSeats = options.roomSeats ?? [
    { id: 's-3', seatTypeId: STANDARD },
    { id: 's-4', seatTypeId: STANDARD },
  ];

  const calls = {
    eligibleArguments: [] as unknown[],
    auditCreates: [] as Record<string, unknown>[],
    reservationDeletes: [] as string[],
    reservationCreates: [] as { showtimeId: string; seatId: string }[],
    bookingSeatDeletes: [] as string[],
    bookingSeatCreates: [] as Record<string, unknown>[],
    bookingUpdates: [] as Record<string, unknown>[],
    ticketUpdates: [] as Record<string, unknown>[],
    paymentsCreated: 0,
    refundsCreated: 0,
    notices: [] as {
      userId: string;
      ticketId: string;
      showtimeStartAt?: string;
    }[],
  };

  const ticketsRepository = {
    withTransaction: <R>(callback: (client: unknown) => R | Promise<R>) =>
      Promise.resolve(callback({})),
    getEligibleShowtimes: (
      movieId: string,
      excludeShowtimeId: string,
      cinemaId: string,
    ) => {
      calls.eligibleArguments.push({ movieId, excludeShowtimeId, cinemaId });
      return Promise.resolve(options.eligibleShowtimes ?? []);
    },
    getTicketModificationByTicketId: () =>
      Promise.resolve(options.existingModification ?? null),
    getShowtimeForModify: () => {
      if (options.targetShowtime === null) return Promise.resolve(null);
      return Promise.resolve(
        showtime({ id: 'st-new', ...options.targetShowtime }),
      );
    },
    getSeatsInRoom: (roomId: string, seatIds: string[]) =>
      Promise.resolve(roomSeats.filter((seat) => seatIds.includes(seat.id))),
    getBlockingReservations: () =>
      Promise.resolve(
        (options.blockingSeatIds ?? []).map((seatId) => ({ seatId })),
      ),
    deleteSeatReservations: (bookingId: string) => {
      calls.reservationDeletes.push(bookingId);
      return Promise.resolve(null);
    },
    createSeatReservations: (
      rows: { showtimeId: string; seatId: string }[],
    ) => {
      calls.reservationCreates.push(...rows);
      return Promise.resolve(null);
    },
    deleteBookingSeats: (bookingId: string) => {
      calls.bookingSeatDeletes.push(bookingId);
      return Promise.resolve(null);
    },
    createBookingSeats: (rows: Record<string, unknown>[]) => {
      calls.bookingSeatCreates.push(...rows);
      return Promise.resolve(null);
    },
    createTicketModification: (data: Record<string, unknown>) => {
      if (options.auditInsertError) {
        return Promise.reject(options.auditInsertError);
      }
      calls.auditCreates.push(data);
      return Promise.resolve(data);
    },
    updateBooking: (id: string, data: Record<string, unknown>) => {
      calls.bookingUpdates.push({ id, data });
      return Promise.resolve(null);
    },
    updateTicket: (id: string, data: Record<string, unknown>) => {
      calls.ticketUpdates.push({ id, data });
      return Promise.resolve(null);
    },
    createPayment: () => {
      calls.paymentsCreated += 1;
      return Promise.resolve(null);
    },
    createRefund: () => {
      calls.refundsCreated += 1;
      return Promise.resolve(null);
    },
  };

  const tickets = {
    requireModifiableTicket: () =>
      Promise.resolve({
        id: 't-1',
        bookingId: 'b-1',
        transfers: [],
        booking: {
          showtimeId: currentShowtime.id,
          totalPrice: { valueOf: () => 160_000 },
          showtime: currentShowtime,
          seats: currentSeats,
        },
      }),
  };
  const sweetboxPolicy = {
    assertComplete: () =>
      options.sweetboxError
        ? Promise.reject(options.sweetboxError)
        : Promise.resolve(),
  };
  const qrService = { mintQrToken: () => 'qr-rotated' };
  const notificationsService = {
    notifyTicketModified: (input: {
      userId: string;
      ticketId: string;
      showtimeStartAt?: string;
    }) => {
      calls.notices.push(input);
      return Promise.resolve();
    },
  };

  const service = new TicketModifyService(
    ticketsRepository as unknown as import('../tickets.repository').TicketsRepository,
    tickets as unknown as import('./tickets.service').TicketsService,
    sweetboxPolicy as unknown as import('src/modules/seats/services/sweetbox-policy').SweetboxPolicy,
    qrService as unknown as import('./ticket-qr.service').TicketQrService,
    notificationsService as unknown as import('../../notifications/notifications.service').NotificationsService,
  );

  return { service, calls };
}

async function captureError(
  run: () => Promise<unknown>,
): Promise<AppException> {
  let caught: unknown;
  try {
    await run();
  } catch (error: unknown) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AppException);
  return caught as AppException;
}

describe('TicketModifyService.modifyTicket', () => {
  it('swaps seats in the current showtime without touching the booking money', async () => {
    const { service, calls } = harness();

    const result = await service.modifyTicket('t-1', 'u-1', {
      newSeatIds: ['s-3', 's-4'],
    });

    expect(result).toEqual({
      ticketId: 't-1',
      showtimeId: 'st-cur',
      seatIds: ['s-3', 's-4'],
      oldTotal: 160_000,
      newTotal: 160_000,
      delta: 0,
    });
    expect(calls.bookingUpdates).toHaveLength(0);
    expect(calls.bookingSeatCreates).toEqual([
      { bookingId: 'b-1', seatId: 's-3', price: 70_000 },
      { bookingId: 'b-1', seatId: 's-4', price: 70_000 },
    ]);
    expect(calls.reservationCreates).toEqual([
      { showtimeId: 'st-cur', seatId: 's-3', userId: 'u-1', bookingId: 'b-1' },
      { showtimeId: 'st-cur', seatId: 's-4', userId: 'u-1', bookingId: 'b-1' },
    ]);
    expect(calls.auditCreates).toEqual([
      {
        ticketId: 't-1',
        actorId: 'u-1',
        fromShowtimeId: 'st-cur',
        toShowtimeId: 'st-cur',
        fromSeatIds: ['s-1', 's-2'],
        toSeatIds: ['s-3', 's-4'],
      },
    ]);
    expect(calls.ticketUpdates).toEqual([
      { id: 't-1', data: { qrToken: 'qr-rotated' } },
    ]);
    // The whole point of the feature: no money row is ever written.
    expect(calls.paymentsCreated).toBe(0);
    expect(calls.refundsCreated).toBe(0);
    // Same showtime, so the notice must not claim a reschedule.
    expect(calls.notices).toEqual([
      { userId: 'u-1', ticketId: 't-1', showtimeStartAt: undefined },
    ]);
  });

  it('moves a showtime in the same room carrying the seats over', async () => {
    const { service, calls } = harness();

    const result = await service.modifyTicket('t-1', 'u-1', {
      newShowtimeId: 'st-new',
    });

    expect(result.showtimeId).toBe('st-new');
    expect(calls.bookingUpdates).toEqual([
      { id: 'b-1', data: { showtimeId: 'st-new' } },
    ]);
    // The rotated QR alone does not tell the user the new time.
    expect(calls.notices).toHaveLength(1);
    expect(calls.notices[0].showtimeStartAt).toEqual(expect.any(String));
    expect(
      new Date(calls.notices[0].showtimeStartAt!).getTime(),
    ).toBeGreaterThan(Date.now());
    // Same room: the paid seat snapshot is not rewritten.
    expect(calls.bookingSeatDeletes).toHaveLength(0);
    expect(calls.bookingSeatCreates).toHaveLength(0);
    expect(calls.reservationCreates).toEqual([
      { showtimeId: 'st-new', seatId: 's-1', userId: 'u-1', bookingId: 'b-1' },
      { showtimeId: 'st-new', seatId: 's-2', userId: 'u-1', bookingId: 'b-1' },
    ]);
  });

  it('rejects a room change without new seats', async () => {
    const { service } = harness({ targetShowtime: { roomId: 'r-2' } });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newShowtimeId: 'st-new' }),
    );

    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });

  it('reprices a room change from the paid snapshot, never from the price list', async () => {
    const { service, calls } = harness({
      targetShowtime: { roomId: 'r-2' },
      roomSeats: [
        { id: 's-9', seatTypeId: STANDARD },
        { id: 's-10', seatTypeId: STANDARD },
      ],
    });

    const result = await service.modifyTicket('t-1', 'u-1', {
      newShowtimeId: 'st-new',
      newSeatIds: ['s-9', 's-10'],
    });

    expect(result.delta).toBe(0);
    expect(calls.bookingSeatCreates).toEqual([
      { bookingId: 'b-1', seatId: 's-9', price: 70_000 },
      { bookingId: 'b-1', seatId: 's-10', price: 70_000 },
    ]);
  });

  it('refuses a seat of another type instead of inventing a payment', async () => {
    const { service, calls } = harness({
      roomSeats: [
        { id: 's-9', seatTypeId: VIP },
        { id: 's-10', seatTypeId: VIP },
      ],
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-9', 's-10'] }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_REQUIRES_PAYMENT);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(calls.paymentsCreated).toBe(0);
    expect(calls.bookingSeatCreates).toHaveLength(0);
  });

  it('refuses a swap that changes how many seats the ticket covers', async () => {
    const { service } = harness({
      roomSeats: [
        { id: 's-9', seatTypeId: STANDARD },
        { id: 's-10', seatTypeId: STANDARD },
      ],
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', {
        newSeatIds: ['s-9', 's-10', 's-3'],
      }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_SEAT_COUNT_MISMATCH);
  });

  it('rejects a showtime of another movie', async () => {
    const { service } = harness({ targetShowtime: { movieId: 'm-2' } });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newShowtimeId: 'st-new' }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('rejects a showtime at another cinema', async () => {
    const { service } = harness({
      targetShowtime: { roomId: 'r-9', room: { cinemaId: 'cin-2' } },
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newShowtimeId: 'st-new' }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
  });

  it('rejects a change once the current showtime is inside the cutoff', async () => {
    const { service } = harness({
      currentShowtime: showtimeStartingInMinutes(40),
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newShowtimeId: 'st-new' }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
  });

  it('rejects a target showtime that is itself inside the cutoff', async () => {
    const { service } = harness({
      targetShowtime: showtimeStartingInMinutes(40),
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newShowtimeId: 'st-new' }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
  });

  it('surfaces the SweetBox pair rule', async () => {
    const sweetboxError = new AppException({
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'A SweetBox pair must be booked together',
      status: HttpStatus.BAD_REQUEST,
    });
    const { service } = harness({ sweetboxError });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-3', 's-4'] }),
    );

    expect(error).toBe(sweetboxError);
  });

  it('rejects seats another booking already holds', async () => {
    const { service } = harness({ blockingSeatIds: ['s-4'] });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-3', 's-4'] }),
    );

    expect(error.code).toBe(ERROR_CODES.SEAT_TAKEN);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('allows exactly one change per ticket', async () => {
    const { service, calls } = harness({
      existingModification: { id: 'mod-1' },
    });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-3', 's-4'] }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_LIMIT_REACHED);
    expect(calls.reservationDeletes).toHaveLength(0);
  });

  it('maps a lost race on the one-change insert to the same 409', async () => {
    const conflict = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
      meta: { modelName: 'TicketModification', target: ['ticket_id'] },
    });
    const { service } = harness({ auditInsertError: conflict });

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-3', 's-4'] }),
    );

    expect(error.code).toBe(ERROR_CODES.MODIFICATION_LIMIT_REACHED);
  });

  it('rejects a request that changes nothing', async () => {
    const { service } = harness();

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', {}),
    );

    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it('rejects the current seat set as-is instead of burning the change', async () => {
    // The seat map marks own seats occupied, so this only arrives from a direct
    // API call: accepting it would use the one change and rotate the QR for
    // nothing.
    const { service, calls } = harness();

    const error = await captureError(() =>
      service.modifyTicket('t-1', 'u-1', { newSeatIds: ['s-2', 's-1'] }),
    );

    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(calls.auditCreates).toHaveLength(0);
    expect(calls.ticketUpdates).toHaveLength(0);
  });

  it('still allows a same-seat move to another showtime', async () => {
    const { service, calls } = harness({
      roomSeats: [
        { id: 's-1', seatTypeId: STANDARD },
        { id: 's-2', seatTypeId: STANDARD },
      ],
    });

    const result = await service.modifyTicket('t-1', 'u-1', {
      newShowtimeId: 'st-new',
      newSeatIds: ['s-1', 's-2'],
    });

    expect(result.showtimeId).toBe('st-new');
    expect(calls.auditCreates).toHaveLength(1);
  });
});

describe('TicketModifyService.getEligibleShowtimes', () => {
  function eligibleRow(
    overrides: Partial<EligibleShowtimeRow> = {},
  ): EligibleShowtimeRow {
    return {
      id: 'st-new',
      ...showtimeStartingInMinutes(3 * 60),
      format: { name: '2D', nameVi: null },
      room: {
        id: 'r-2',
        name: 'Screen 2',
        nameVi: null,
        cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      },
      ...overrides,
    };
  }

  it('asks only for the ticket own cinema', async () => {
    const { service, calls } = harness();

    await service.getEligibleShowtimes('t-1', 'u-1', 'en');

    expect(calls.eligibleArguments).toEqual([
      { movieId: 'm-1', excludeShowtimeId: 'st-cur', cinemaId: 'cin-1' },
    ]);
  });

  it('maps repository rows (format included) to the wire shape', async () => {
    const { service } = harness({ eligibleShowtimes: [eligibleRow()] });

    const [option] = await service.getEligibleShowtimes('t-1', 'u-1', 'en');

    expect(option).toMatchObject({
      showtimeId: 'st-new',
      format: '2D',
      cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      room: { id: 'r-2', name: 'Screen 2' },
    });
  });

  it('flags a room change as requiring new seats', async () => {
    const { service } = harness({
      eligibleShowtimes: [
        eligibleRow({ room: { ...eligibleRow().room, id: 'r-2' } }),
      ],
    });

    const [option] = await service.getEligibleShowtimes('t-1', 'u-1', 'en');

    expect(option.requiresSeatSelection).toBe(true);
  });

  it('keeps the current seats when the room is unchanged', async () => {
    const { service } = harness({
      eligibleShowtimes: [
        eligibleRow({ room: { ...eligibleRow().room, id: 'r-1' } }),
      ],
    });

    const [option] = await service.getEligibleShowtimes('t-1', 'u-1', 'en');

    expect(option.requiresSeatSelection).toBe(false);
  });

  it('drops showtimes inside the two-hour cutoff', async () => {
    const { service } = harness({
      eligibleShowtimes: [
        eligibleRow({ id: 'st-too-soon', ...showtimeStartingInMinutes(30) }),
        eligibleRow({ id: 'st-ninety-min', ...showtimeStartingInMinutes(90) }),
        eligibleRow({ id: 'st-later', ...showtimeStartingInMinutes(3 * 60) }),
      ],
    });

    const options = await service.getEligibleShowtimes('t-1', 'u-1', 'en');

    // 90 minutes out was a valid target under the old one-hour window.
    expect(options.map((option) => option.showtimeId)).toEqual(['st-later']);
  });
});
