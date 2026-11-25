import {
  Injectable,
  NotFoundException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { SeatsRepository } from '../seats.repository';
import { RedisService } from '../../../integrations/redis/redis.service';
import { KeyedMutex } from '../keyed-mutex';
import { SweetboxPolicy } from './sweetbox-policy';
import { AppException } from '../../../common/response/error.response';
import { ERROR_CODES } from '../../../common/constants/error-codes';
import { SEAT_HOLD_TTL_SECONDS } from '../../../common/constants/booking';
import type { SeatHoldResponse } from '../interfaces/seat-hold-response.interface';

/**
 * Holds: `seat:{showtimeId}:{seatId}` → userId, TTL 600s. One key per seat
 * so `SET NX` enforces single-holder; value = owner (own vs foreign told
 * apart, no second index). No Lua (TS-only): cross-instance safety = `SET NX`
 * + rollback, in-process order = KeyedMutex, double-sale arbiter =
 * `SeatReservation @@unique`. Accepted race: snapshot→DEL window (ms vs
 * 600s TTL) can only drop a hold (`SEAT_TAKEN`), never double-sell.
 */
@Injectable()
export class SeatHoldsService {
  private readonly logger = new Logger(SeatHoldsService.name);

  constructor(
    private readonly seatsRepository: SeatsRepository,
    private readonly redis: RedisService,
    private readonly mutex: KeyedMutex,
    private readonly sweetboxPolicy: SweetboxPolicy,
  ) {}

  /**
   * Set-replacement hold (§4.6), per-showtime serialised: validate → reject
   * committed/foreign holds → drop deselected own → claim via `SET NX EX 600`
   * with rollback to `SEAT_TAKEN`.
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
   * Release booked seats post-commit (`POST /bookings`). PG is arbiter;
   * Redis never inside that transaction — leftovers just expire.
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

  private async upsertHoldsWithoutLock(
    userId: string,
    showtimeId: string,
    seatIds: string[],
  ): Promise<SeatHoldResponse> {
    const uniqueSeatIds = [...new Set(seatIds)];
    const ttl = SEAT_HOLD_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    const showtime = await this.seatsRepository.getShowtimeRoom(showtimeId);
    if (!showtime) throw new NotFoundException('Showtime not found');

    const roomSeats = await this.seatsRepository.getRoomSeatIds(
      showtime.roomId,
    );
    const roomSeatIds = new Set(roomSeats.map((seat) => seat.id));
    if (uniqueSeatIds.some((id) => !roomSeatIds.has(id))) {
      throw new NotFoundException('Some seats do not belong to this showtime');
    }

    // A SweetBox cell is sold as a pair: hold the whole cell or none of it.
    await this.sweetboxPolicy.assertComplete(showtime.roomId, uniqueSeatIds);

    const committed = await this.seatsRepository.getCommittedReservations(
      showtimeId,
      uniqueSeatIds,
    );
    if (committed.length > 0) throw this.buildSeatTakenError();

    const owners = await this.getSeatHoldOwners(showtimeId);
    for (const seatId of uniqueSeatIds) {
      const owner = owners.get(seatId);
      if (owner && owner !== userId) throw this.buildSeatTakenError();
    }

    const selected = new Set(uniqueSeatIds);
    const staleOwn = [...owners]
      .filter(([seatId, owner]) => owner === userId && !selected.has(seatId))
      .map(([seatId]) => seatId);
    if (staleOwn.length > 0) {
      await this.releaseOwnHeldSeats(userId, showtimeId, staleOwn);
    }

    const acquired: string[] = [];
    try {
      for (const seatId of uniqueSeatIds) {
        const key = this.holdKey(showtimeId, seatId);

        if (owners.get(seatId) === userId) {
          await this.redis.set(key, userId, ttl);
          continue;
        }

        if (await this.redis.setNx(key, userId, ttl)) {
          acquired.push(seatId);
          continue;
        }

        // Snapshot may be stale — re-read before conceding the seat.
        const currentOwner = await this.redis.get(key);
        if (currentOwner === userId) {
          await this.redis.set(key, userId, ttl);
          continue;
        }
        throw this.buildSeatTakenError();
      }
    } catch (error) {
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
   * Best-effort `DEL` of snapshot-owned seats (re-read first so re-claimed
   * keys survive). Returns deleted count, never throws on 0.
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
