import {
  Injectable,
  NotFoundException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { RedisService } from '../../integrations/redis/redis.service';
import { KeyedMutex } from './keyed-mutex';
import { AppException } from '../../common/response/error.response';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { SEAT_HOLD_TTL_SECONDS } from '../../common/constants/booking';

export interface SeatHoldResponse {
  seatIds: string[];
  expiresAt: string;
  ttlSeconds: number;
}

/**
 * Redis key model: `seat:{showtimeId}:{seatId}` → **userId**, TTL 600s.
 *
 * One key per seat means Redis itself enforces "a seat has at most one
 * holder" through `SET … NX`. The value is the owner, so a seat's holder is
 * readable without a second index, and the caller's own seats can be told
 * apart from other people's.
 *
 * Why not Lua: the project is TypeScript-only, so cross-instance atomicity is
 * built from `SET NX` + rollback (see `upsertHolds`), with a process-local
 * {@link KeyedMutex} serialising callers inside this instance. PostgreSQL's
 * `@@unique([showtimeId, seatId])` on `SeatReservation` remains the arbiter
 * that actually prevents a double sale.
 *
 * Residual race (accepted): between the snapshot and a `DEL` of our own stale
 * seat, that key could in principle have expired and been re-claimed by
 * someone else — a read-then-delete cannot be made atomic without Lua. The
 * window is milliseconds against a 600s TTL, and even if it were hit the
 * worst case is a dropped hold (the loser gets `SEAT_TAKEN`), never a
 * double-booked seat.
 */
@Injectable()
export class SeatHoldsService {
  private readonly logger = new Logger(SeatHoldsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly mutex: KeyedMutex,
  ) {}

  // ------------------------------------------------------------- mutations

  /**
   * Set-replacement hold (contract §4.6), serialised per showtime:
   * 1. validate showtime + seats against PostgreSQL
   * 2. reject seats already committed to a booking (`SEAT_TAKEN`)
   * 3. snapshot live holds → reject seats owned by anyone else (`SEAT_TAKEN`)
   * 4. drop the caller's own holds no longer selected
   * 5. claim the selected seats with `SET NX EX 600` — on a lost race, roll
   *    back whatever this call claimed and answer `SEAT_TAKEN`
   */
  async upsertHolds(
    userId: string,
    showtimeId: string,
    seatIds: string[],
  ): Promise<SeatHoldResponse> {
    return this.mutex.runExclusiveByKey(showtimeId, () =>
      this.upsertHoldsWithoutLock(userId, showtimeId, seatIds),
    );
  }

  /** Release all of the caller's holds for a showtime (contract §4.8). */
  async releaseAllHoldsForShowtime(
    userId: string,
    showtimeId: string,
  ): Promise<{ released: boolean }> {
    return this.mutex.runExclusiveByKey(showtimeId, async () => {
      const owners = await this.getSeatHoldOwners(showtimeId);
      const own = [...owners].filter(([, owner]) => owner === userId);
      if (own.length === 0) return { released: false };

      await this.releaseOwnHeldSeats(
        userId,
        showtimeId,
        own.map(([seatId]) => seatId),
      );
      return { released: true };
    });
  }

  /**
   * Drop the holds for specific seats the caller has just booked — used by
   * `POST /bookings` **after** its transaction commits. Redis is never written
   * inside that transaction: PostgreSQL is the arbiter, and a hold left behind
   * here would only expire harmlessly on its own.
   */
  async releaseBookedSeatsFromHold(
    userId: string,
    showtimeId: string,
    seatIds: string[],
  ): Promise<void> {
    const uniqueSeatIds = [...new Set(seatIds)];
    if (uniqueSeatIds.length === 0) return;

    await this.mutex.runExclusiveByKey(showtimeId, () =>
      this.releaseOwnHeldSeats(userId, showtimeId, uniqueSeatIds),
    );
  }

  // ---------------------------------------------------------------- reads

  /**
   * Caller's live hold for the showtime (restore after refresh, contract
   * §4.7). Empty result instead of 404 — the frontend treats "no hold" as a
   * normal state.
   */
  async getMyHoldForShowtime(
    userId: string,
    showtimeId: string,
  ): Promise<{ seatIds: string[]; expiresAt: string | null }> {
    const owners = await this.getSeatHoldOwners(showtimeId);
    const own = [...owners]
      .filter(([, owner]) => owner === userId)
      .map(([seatId]) => seatId);

    // Every seat in one request shares a single deadline; read it from the
    // first key rather than trusting a value written by an older version.
    const firstOwnSeat = own.find(Boolean);
    if (!firstOwnSeat) return { seatIds: [], expiresAt: null };

    const ttl = await this.redis.getTimeToLive(
      this.holdKey(showtimeId, firstOwnSeat),
    );

    return {
      seatIds: own,
      expiresAt:
        ttl > 0 ? new Date(Date.now() + ttl * 1000).toISOString() : null,
    };
  }

  /**
   * Live `seatId → userId` map for a showtime. Shared by `SeatsService`
   * (mark held seats) and `BookingsService` (fail fast on someone else's
   * hold) so the key layout lives in exactly one place.
   *
   * Throws `503 SERVICE_UNAVAILABLE` when Redis is down — read callers decide
   * whether to degrade (both do: they fall back to PostgreSQL only).
   */
  async getSeatHoldOwners(showtimeId: string): Promise<Map<string, string>> {
    const keys = await this.redis.scanKeys(this.holdPattern(showtimeId));
    if (keys.length === 0) return new Map();

    const values = await this.redis.getMany(keys);
    const owners = new Map<string, string>();
    keys.forEach((key, index) => {
      const seatId = this.seatIdFromKey(key);
      const owner = values[index];
      if (seatId && owner) owners.set(seatId, owner);
    });
    return owners;
  }

  // ------------------------------------------------------------- internals

  private async upsertHoldsWithoutLock(
    userId: string,
    showtimeId: string,
    seatIds: string[],
  ): Promise<SeatHoldResponse> {
    const uniqueSeatIds = [...new Set(seatIds)];
    const ttl = SEAT_HOLD_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    // 1. Validate showtime + seat ownership against PostgreSQL
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: { roomId: true },
    });
    if (!showtime) throw new NotFoundException('Showtime not found');

    const roomSeats = await this.prisma.seat.findMany({
      where: { roomId: showtime.roomId },
      select: { id: true },
    });
    const roomSeatIds = new Set(roomSeats.map((seat) => seat.id));
    if (uniqueSeatIds.some((id) => !roomSeatIds.has(id))) {
      throw new NotFoundException('Some seats do not belong to this showtime');
    }

    // 2. Seats already committed to a booking are gone for good
    const committed = await this.prisma.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: uniqueSeatIds },
        bookingId: { not: null },
      },
      select: { seatId: true },
    });
    if (committed.length > 0) throw this.buildSeatTakenError();

    // 3. Snapshot live holds → another user in the way is a conflict
    const owners = await this.getSeatHoldOwners(showtimeId);
    for (const seatId of uniqueSeatIds) {
      const owner = owners.get(seatId);
      if (owner && owner !== userId) throw this.buildSeatTakenError();
    }

    // 4. Set-replacement: release our own seats that were deselected
    const selected = new Set(uniqueSeatIds);
    const staleOwn = [...owners]
      .filter(([seatId, owner]) => owner === userId && !selected.has(seatId))
      .map(([seatId]) => seatId);
    if (staleOwn.length > 0) {
      await this.releaseOwnHeldSeats(userId, showtimeId, staleOwn);
    }

    // 5. Claim. `SET NX` is what makes this safe against other instances —
    //    the mutex only orders callers inside this one.
    const acquired: string[] = [];
    try {
      for (const seatId of uniqueSeatIds) {
        const key = this.holdKey(showtimeId, seatId);

        if (owners.get(seatId) === userId) {
          // Refresh an existing hold: same value, TTL restarts at 600s
          await this.redis.set(key, userId, ttl);
          continue;
        }

        if (await this.redis.setNx(key, userId, ttl)) {
          acquired.push(seatId);
          continue;
        }

        // Lost the race after our snapshot — whoever won now owns it
        const currentOwner = await this.redis.get(key);
        if (currentOwner === userId) {
          await this.redis.set(key, userId, ttl);
          continue;
        }
        throw this.buildSeatTakenError();
      }
    } catch (error) {
      // Never leave a half-claimed selection behind
      if (acquired.length > 0) {
        await this.releaseOwnHeldSeats(userId, showtimeId, acquired).catch(
          () => 0,
        );
      }
      throw error;
    }

    return {
      seatIds: uniqueSeatIds,
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: ttl,
    };
  }

  /**
   * Best-effort `DEL` of seats the snapshot says we own — each key is re-read
   * first so a hold that expired and was re-claimed survives.
   *
   * Returns the number of deleted keys. Never throws for a zero result.
   */
  private async releaseOwnHeldSeats(
    userId: string,
    showtimeId: string,
    seatIds: string[],
  ): Promise<number> {
    let deleted = 0;
    for (const seatId of seatIds) {
      const key = this.holdKey(showtimeId, seatId);
      if ((await this.redis.get(key)) === userId) {
        deleted += await this.redis.delete(key);
      }
    }
    if (deleted > 0) {
      this.logger.debug(
        `released ${deleted} hold(s) for user ${userId} on showtime ${showtimeId}`,
      );
    }
    return deleted;
  }

  private holdKey(showtimeId: string, seatId: string): string {
    return `seat:${showtimeId}:${seatId}`;
  }

  private holdPattern(showtimeId: string): string {
    return `seat:${showtimeId}:*`;
  }

  /** `seat:{showtimeId}:{seatId}` → seatId, or null for a foreign key. */
  private seatIdFromKey(key: string): string | null {
    const parts = key.split(':');
    return parts.length === 3 && parts[0] === 'seat'
      ? (parts[2] ?? null)
      : null;
  }

  private buildSeatTakenError(): AppException {
    return new AppException({
      code: ERROR_CODES.SEAT_TAKEN,
      message: 'Some selected seats are no longer available',
      status: HttpStatus.CONFLICT,
    });
  }
}
