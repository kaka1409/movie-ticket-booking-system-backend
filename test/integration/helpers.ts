import type { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import type { Prisma } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { RedisService } from '../../src/integrations/redis/redis.service';
import {
  wallClockDate,
  wallClockTime,
} from '../../src/common/utils/showtime-fixture';

/**
 * Dedicated integration-test database on the NATIVE Postgres (5432).
 * NEVER point this at the dev `primseat` DB — specs truncate every table.
 */
export const TEST_DATABASE_URL =
  'postgresql://postgres:bbkulzkem123@localhost:5432/primeseat_test';

/**
 * Seat-hold specs share the Docker Redis but on a dedicated logical DB so a
 * stray `FLUSHDB` can never touch dev holds (DB 0).
 */
export const TEST_REDIS = { host: 'localhost', port: 9001, db: 15 } as const;

/** ConfigService stand-in: PrismaService/RedisService only read a few keys. */
function stubConfigService(values: Record<string, unknown>): ConfigService {
  return {
    getOrThrow: (key: string) => {
      if (key in values) return values[key];
      throw new Error(`Unexpected env read in integration test: ${key}`);
    },
    get: <T>(key: string, defaultValue?: T): T | undefined =>
      (key in values ? values[key] : defaultValue) as T | undefined,
  } as unknown as ConfigService;
}

export function createPrismaService(): PrismaService {
  return new PrismaService(
    stubConfigService({ DATABASE_URL: TEST_DATABASE_URL }),
  );
}

export function createRedisService(): RedisService {
  return new RedisService(
    stubConfigService({
      REDIS_HOST: TEST_REDIS.host,
      REDIS_PORT: TEST_REDIS.port,
      REDIS_DB: TEST_REDIS.db,
      REDIS_PASSWORD: '',
    }),
  );
}

export function createTestRedisConnection(): Redis {
  return new Redis(TEST_REDIS);
}

let seedCounter = 0;
function nextKey(prefix: string): string {
  seedCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${seedCounter}`;
}

/**
 * Wipe every public table. `TRUNCATE ... CASCADE` in one statement is the
 * reliable order-free reset; the migration bookkeeping table is excluded.
 */
export async function resetDb(prisma: PrismaService): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const names = tables
    .map((row) => row.tablename)
    .filter((name) => !name.startsWith('_prisma'));
  if (names.length === 0) return;
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${names.map((name) => `"${name}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}

// ─── Seed fixtures ─────────────────────────────────────────────────────────
// Every helper writes through the real client so a schema drift fails loudly
// here instead of being papered over by a mock.

export function seedUser(
  prisma: PrismaService,
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
) {
  return prisma.user.create({
    data: {
      ...data,
      email: data.email ?? `${nextKey('user')}@test.local`,
      passwordHash: data.passwordHash ?? 'test-password-hash',
      fullname: data.fullname ?? 'Integration Test User',
    },
  });
}

/** The `payment.method` FK requires a catalog row before any Payment insert. */
export async function seedPaymentMethodCatalog(
  prisma: PrismaService,
): Promise<void> {
  await prisma.paymentMethodOption.upsert({
    where: { id: 'simulated' },
    create: {
      id: 'simulated',
      nameEn: 'Simulated Gateway',
      descriptionEn: 'Integration-test payment method',
    },
    update: {},
  });
}

export async function seedCinemaRoom(prisma: PrismaService) {
  const cinema = await prisma.cinema.create({
    data: { name: nextKey('Cinema'), address: '1 Test Street' },
  });
  const room = await prisma.room.create({
    data: { cinemaId: cinema.id, name: nextKey('Room') },
  });
  return { cinema, room };
}

export async function seedSeatType(
  prisma: PrismaService,
  data: { name?: string; basePrice?: number } = {},
) {
  return prisma.seatType.create({
    data: {
      name: data.name ?? nextKey('SeatType'),
      basePrice: data.basePrice ?? 50_000,
    },
  });
}

export function seedSeat(
  prisma: PrismaService,
  data: {
    roomId: string;
    seatTypeId: string;
    rowLabel?: string;
    seatNumber: number;
  },
) {
  return prisma.seat.create({
    data: {
      roomId: data.roomId,
      seatTypeId: data.seatTypeId,
      rowLabel: data.rowLabel ?? 'A',
      seatNumber: data.seatNumber,
    },
  });
}

export async function seedFormat(prisma: PrismaService) {
  return prisma.format.create({ data: { name: nextKey('Format') } });
}

export async function seedMovie(
  prisma: PrismaService,
  data: {
    title?: string;
    slug?: string;
    status?: 'now_showing' | 'coming_soon' | 'ended';
    releaseDate?: Date;
    rating?: number;
    genres?: string[];
  } = {},
) {
  const movie = await prisma.movie.create({
    data: {
      title: data.title ?? nextKey('Movie'),
      slug: data.slug ?? nextKey('movie'),
      status: data.status ?? 'now_showing',
      releaseDate: data.releaseDate,
      rating: data.rating,
    },
  });
  for (const genreName of data.genres ?? []) {
    const genre = await prisma.genre.upsert({
      where: { name: genreName },
      create: { name: genreName },
      update: {},
    });
    await prisma.movieGenre.create({
      data: { movieId: movie.id, genreId: genre.id },
    });
  }
  return movie;
}

/**
 * user → cinema → room → movie → format → showtime. Seats are opt-in via
 * `seedSeat` — bookings/payments don't need them.
 */
export async function seedShowtimeContext(prisma: PrismaService) {
  const user = await seedUser(prisma);
  const { cinema, room } = await seedCinemaRoom(prisma);
  const movie = await seedMovie(prisma);
  const format = await seedFormat(prisma);
  const showtime = await prisma.showtime.create({
    data: {
      movieId: movie.id,
      roomId: room.id,
      formatId: format.id,
      date: wallClockDate(2030, 1, 15),
      startTime: wallClockTime(19, 0),
      endTime: wallClockTime(21, 0),
    },
  });
  return { user, cinema, room, movie, format, showtime };
}

export function seedBooking(
  prisma: PrismaService,
  data: {
    userId: string;
    showtimeId: string;
    status?: 'pending' | 'paid' | 'expired' | 'cancelled';
    totalPrice?: number;
    expiresAt?: Date | null;
  },
) {
  return prisma.booking.create({
    data: {
      userId: data.userId,
      showtimeId: data.showtimeId,
      status: data.status ?? 'pending',
      totalPrice: data.totalPrice ?? 150_000,
      expiresAt:
        data.expiresAt === undefined
          ? new Date(Date.now() + 15 * 60_000)
          : data.expiresAt,
    },
  });
}

export function seedPayment(
  prisma: PrismaService,
  data: {
    bookingId: string;
    method?: 'vnpay' | 'momo' | 'simulated';
    amount?: number;
    status?: 'pending' | 'success' | 'failed' | 'expired';
    kind?:
      'booking' | 'transfer' | 'modification_topup' | 'modification_refund';
    transferId?: string;
    expiresAt?: Date | null;
    transactionRef?: string;
  },
) {
  return prisma.payment.create({
    data: {
      bookingId: data.bookingId,
      transferId: data.transferId,
      method: data.method ?? 'simulated',
      amount: data.amount ?? 150_000,
      status: data.status ?? 'pending',
      kind: data.kind ?? 'booking',
      expiresAt: data.expiresAt,
      transactionRef: data.transactionRef,
    },
  });
}

export function seedRefund(
  prisma: PrismaService,
  data: {
    paymentId: string;
    amount?: number;
    status?: 'pending' | 'processing' | 'succeeded' | 'failed';
  },
) {
  return prisma.refund.create({
    data: {
      paymentId: data.paymentId,
      amount: data.amount ?? 150_000,
      status: data.status ?? 'pending',
    },
  });
}

export function seedTicket(
  prisma: PrismaService,
  data: {
    bookingId: string;
    ownerId: string;
    status?: 'active' | 'used' | 'expired' | 'cancelled' | 'refunded';
    revokedAt?: Date | null;
  },
) {
  return prisma.ticket.create({
    data: {
      bookingId: data.bookingId,
      ownerId: data.ownerId,
      qrToken: nextKey('qr'),
      status: data.status ?? 'active',
      revokedAt: data.revokedAt,
    },
  });
}

export function seedTransfer(
  prisma: PrismaService,
  data: {
    ticketId: string;
    senderId: string;
    recipientId: string;
    amount?: number;
    status?:
      | 'pending'
      | 'awaiting_payment'
      | 'accepted'
      | 'declined'
      | 'cancelled'
      | 'expired';
    paymentExpiresAt?: Date | null;
  },
) {
  return prisma.ticketTransfer.create({
    data: {
      ticketId: data.ticketId,
      senderId: data.senderId,
      recipientId: data.recipientId,
      amount: data.amount ?? 150_000,
      status: data.status ?? 'pending',
      paymentExpiresAt: data.paymentExpiresAt,
    },
  });
}
