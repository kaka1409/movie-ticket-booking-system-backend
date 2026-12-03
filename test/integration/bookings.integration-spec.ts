import { PrismaService } from '../../src/database/prisma/prisma.service';
import { BookingsRepository } from '../../src/modules/bookings/bookings.repository';
import { PaymentsRepository } from '../../src/modules/payments/payments.repository';
import {
  createPrismaService,
  resetDb,
  seedBooking,
  seedPaymentMethodCatalog,
  seedSeat,
  seedSeatType,
  seedShowtimeContext,
} from './helpers';

/**
 * Conditional state transitions and the seat-reservation unique arbiter —
 * the invariants a mocked repository can never prove.
 */
describe('BookingsRepository (integration)', () => {
  let prisma: PrismaService;
  let repository: BookingsRepository;
  let paymentsRepository: PaymentsRepository;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    repository = new BookingsRepository(prisma);
    paymentsRepository = new PaymentsRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    await seedPaymentMethodCatalog(prisma);
  });

  it('lets exactly one of expire vs settle win a pending booking', async () => {
    const context = await seedShowtimeContext(prisma);
    const booking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
    });
    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        method: 'simulated',
        amount: 150_000,
        status: 'pending',
        kind: 'booking',
      },
    });
    const now = new Date();

    // The real race: the expiry sweep and the IPN settle hit the same row.
    const [expire, settle] = await Promise.all([
      repository.expireBookingIfPending(booking.id),
      paymentsRepository.settlePendingBooking(booking.id, payment.id, now),
    ]);

    // Whichever loses sees count 0 — never both writes landing.
    expect(expire.count + settle.count).toBe(1);
    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    if (expire.count === 1) {
      expect(row.status).toBe('expired');
      expect(row.settledPaymentId).toBeNull();
    } else {
      expect(row.status).toBe('paid');
      expect(row.settledPaymentId).toBe(payment.id);
    }
  });

  it('expireBookingIfPending is a no-op on a paid booking', async () => {
    const context = await seedShowtimeContext(prisma);
    const booking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      status: 'paid',
    });

    const result = await repository.expireBookingIfPending(booking.id);

    expect(result.count).toBe(0);
    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(row.status).toBe('paid');
  });

  it('getExpiredPendingBookingIds returns only pending rows past expiry', async () => {
    const context = await seedShowtimeContext(prisma);
    const now = new Date();
    const expired = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      expiresAt: new Date(now.getTime() - 1000),
    });
    const stillLive = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    const alreadyPaid = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      status: 'paid',
      expiresAt: new Date(now.getTime() - 1000),
    });

    const candidates = await repository.getExpiredPendingBookingIds(now);
    const ids = candidates.map((row) => row.id);

    expect(ids).toContain(expired.id);
    expect(ids).not.toContain(stillLive.id);
    expect(ids).not.toContain(alreadyPaid.id);
  });

  it('enforces one live seat reservation per (showtime, seat) at the DB level', async () => {
    const context = await seedShowtimeContext(prisma);
    const seatType = await seedSeatType(prisma);
    const seat = await seedSeat(prisma, {
      roomId: context.room.id,
      seatTypeId: seatType.id,
      seatNumber: 1,
    });
    const bookingA = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
    });
    const bookingB = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
    });

    await repository.createSeatReservations([
      {
        showtimeId: context.showtime.id,
        seatId: seat.id,
        userId: context.user.id,
        bookingId: bookingA.id,
      },
    ]);

    // The @@unique([showtimeId, seatId]) is the real double-sale arbiter:
    // the second booking's insert must be rejected by Postgres, not by a
    // read-then-write check.
    await expect(
      repository.createSeatReservations([
        {
          showtimeId: context.showtime.id,
          seatId: seat.id,
          userId: context.user.id,
          bookingId: bookingB.id,
        },
      ]),
    ).rejects.toMatchObject({ code: 'P2002' });

    const reservations = await prisma.seatReservation.findMany({
      where: { showtimeId: context.showtime.id },
    });
    expect(reservations).toHaveLength(1);
    expect(reservations[0]?.bookingId).toBe(bookingA.id);
  });
});
