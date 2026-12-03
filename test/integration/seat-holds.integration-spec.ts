import { PrismaService } from '../../src/database/prisma/prisma.service';
import { RedisService } from '../../src/integrations/redis/redis.service';
import { KeyedMutex } from '../../src/modules/seats/keyed-mutex';
import { SeatsRepository } from '../../src/modules/seats/seats.repository';
import { SeatHoldsService } from '../../src/modules/seats/services/seat-holds.service';
import { SweetboxPolicy } from '../../src/modules/seats/services/sweetbox-policy';
import { AppException } from '../../src/common/response/error.response';
import {
  createPrismaService,
  createRedisService,
  createTestRedisConnection,
  resetDb,
  seedBooking,
  seedPaymentMethodCatalog,
  seedSeat,
  seedSeatType,
  seedShowtimeContext,
  seedUser,
} from './helpers';
import type Redis from 'ioredis';

/**
 * Seat holds against the REAL Redis (db 15 on :9001) plus real Postgres —
 * `SET NX` single-holder semantics, TTL, set-replacement release and the
 * committed-reservation rejection are exactly what mocks cannot verify.
 */
describe('SeatHoldsService (integration)', () => {
  let prisma: PrismaService;
  let redisService: RedisService;
  let redisConnection: Redis;
  let service: SeatHoldsService;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    redisService = createRedisService();
    redisConnection = createTestRedisConnection();
    const seatsRepository = new SeatsRepository(prisma);
    service = new SeatHoldsService(
      seatsRepository,
      redisService,
      new KeyedMutex(),
      new SweetboxPolicy(seatsRepository),
    );
  });

  afterAll(async () => {
    await redisConnection.quit();
    await redisService.onModuleDestroy();
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    await seedPaymentMethodCatalog(prisma);
    await redisConnection.flushdb();
  });

  /** room with two plain seats + a showtime that owns them. */
  async function seedSeatedShowtime() {
    const context = await seedShowtimeContext(prisma);
    const seatType = await seedSeatType(prisma);
    const seatA = await seedSeat(prisma, {
      roomId: context.room.id,
      seatTypeId: seatType.id,
      seatNumber: 1,
    });
    const seatB = await seedSeat(prisma, {
      roomId: context.room.id,
      seatTypeId: seatType.id,
      seatNumber: 2,
    });
    return { ...context, seatA, seatB };
  }

  it('acquires holds with a 600s TTL and reports them back', async () => {
    const { user, showtime, seatA, seatB } = await seedSeatedShowtime();

    const response = await service.upsertHolds(user.id, showtime.id, [
      seatA.id,
      seatB.id,
    ]);

    expect(response.seatIds.sort()).toEqual([seatA.id, seatB.id].sort());
    expect(response.ttlSeconds).toBe(600);
    expect(new Date(response.expiresAt).getTime()).toBeGreaterThan(Date.now());

    const mine = await service.getMyHoldForShowtime(user.id, showtime.id);
    expect(mine.seatIds.sort()).toEqual([seatA.id, seatB.id].sort());
    expect(mine.expiresAt).not.toBeNull();

    // The raw key carries the owner and a real TTL.
    const raw = await redisConnection.get(`seat:${showtime.id}:${seatA.id}`);
    expect(raw).toBe(user.id);
    const ttl = await redisConnection.ttl(`seat:${showtime.id}:${seatA.id}`);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(600);
  });

  it('rejects a second user claiming an already-held seat (SEAT_TAKEN)', async () => {
    const { user, showtime, seatA, seatB } = await seedSeatedShowtime();
    const rival = await seedUser(prisma);

    await service.upsertHolds(user.id, showtime.id, [seatA.id, seatB.id]);

    await expect(
      service.upsertHolds(rival.id, showtime.id, [seatA.id]),
    ).rejects.toMatchObject({ code: 'SEAT_TAKEN' });
    // The failed claim must not have left a partial hold behind.
    const owners = await service.getSeatHoldOwners(showtime.id);
    expect(owners.get(seatA.id)).toBe(user.id);
    expect(owners.get(seatB.id)).toBe(user.id);
  });

  it('set-replacement releases deselected own seats', async () => {
    const { user, showtime, seatA, seatB } = await seedSeatedShowtime();

    await service.upsertHolds(user.id, showtime.id, [seatA.id, seatB.id]);
    const narrowed = await service.upsertHolds(user.id, showtime.id, [
      seatA.id,
    ]);

    expect(narrowed.seatIds).toEqual([seatA.id]);
    const owners = await service.getSeatHoldOwners(showtime.id);
    expect(owners.has(seatB.id)).toBe(false);
    expect(owners.get(seatA.id)).toBe(user.id);
    // The released seat is claimable by someone else immediately.
    const rival = await seedUser(prisma);
    await service.upsertHolds(rival.id, showtime.id, [seatB.id]);
    expect((await service.getSeatHoldOwners(showtime.id)).get(seatB.id)).toBe(
      rival.id,
    );
  });

  it('releaseAllHoldsForShowtime frees every own hold and is idempotent', async () => {
    const { user, showtime, seatA, seatB } = await seedSeatedShowtime();

    await service.upsertHolds(user.id, showtime.id, [seatA.id, seatB.id]);

    const first = await service.releaseAllHoldsForShowtime(
      user.id,
      showtime.id,
    );
    expect(first.released).toBe(true);
    expect((await service.getSeatHoldOwners(showtime.id)).size).toBe(0);

    const second = await service.releaseAllHoldsForShowtime(
      user.id,
      showtime.id,
    );
    expect(second.released).toBe(false);
  });

  it('rejects a hold on a seat with a committed reservation', async () => {
    const { user, showtime, seatA, seatB } = await seedSeatedShowtime();
    const booking = await seedBooking(prisma, {
      userId: user.id,
      showtimeId: showtime.id,
      status: 'paid',
      expiresAt: null,
    });
    await prisma.seatReservation.create({
      data: {
        showtimeId: showtime.id,
        seatId: seatA.id,
        userId: user.id,
        bookingId: booking.id,
      },
    });

    await expect(
      service.upsertHolds(user.id, showtime.id, [seatA.id, seatB.id]),
    ).rejects.toBeInstanceOf(AppException);
    // Nothing was claimed — the committed seat stays reserved, the free one free.
    const owners = await service.getSeatHoldOwners(showtime.id);
    expect(owners.size).toBe(0);
  });
});
