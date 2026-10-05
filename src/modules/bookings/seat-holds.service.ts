import { Injectable, NotFoundException, HttpStatus } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { SEAT_HOLD_TTL_SECONDS } from 'src/common/constants/booking';
import { Prisma } from 'src/generated/prisma/client';

export interface SeatHoldResponse {
  seatIds: string[];
  expiresAt: string;
  ttlSeconds: number;
}

@Injectable()
export class SeatHoldsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Set-replacement hold (contract §4.6), one transaction:
   * 1. lazy-delete stale holds for the showtime
   * 2. release the caller's own holds no longer selected
   * 3. conflict check against live rows owned by someone else → SEAT_TAKEN
   * 4. upsert requested seats with `expiresAt = now + 360s` (refresh resets TTL)
   */
  async upsertHolds(userId: string, showtimeId: string, seatIds: string[]) {
    const uniqueSeatIds = [...new Set(seatIds)];
    const expiresAt = new Date(Date.now() + SEAT_HOLD_TTL_SECONDS * 1000);

    try {
      return await this.prisma.$transaction(async (tx) => {
        return this.runUpsert(tx, userId, showtimeId, uniqueSeatIds, expiresAt);
      });
    } catch (error) {
      // Race: another tx grabbed a seat between our conflict check and upsert
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppException({
          code: ERROR_CODES.SEAT_TAKEN,
          message: 'Some selected seats are no longer available',
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }
  }

  private async runUpsert(
    tx: Prisma.TransactionClient,
    userId: string,
    showtimeId: string,
    uniqueSeatIds: string[],
    expiresAt: Date,
  ) {
    const showtime = await tx.showtime.findUnique({
      where: { id: showtimeId },
      select: { roomId: true },
    });
    if (!showtime) throw new NotFoundException('Showtime not found');

    const roomSeats = await tx.seat.findMany({
      where: { roomId: showtime.roomId },
      select: { id: true },
    });
    const roomSeatIds = new Set(roomSeats.map((s) => s.id));
    if (uniqueSeatIds.some((id) => !roomSeatIds.has(id))) {
      throw new NotFoundException('Some seats do not belong to this showtime');
    }

    const now = new Date();
    await tx.seatReservation.deleteMany({
      where: { showtimeId, bookingId: null, expiresAt: { lte: now } },
    });

    const ownHolds = await tx.seatReservation.findMany({
      where: { showtimeId, userId, bookingId: null },
      select: { id: true, seatId: true },
    });
    const selected = new Set(uniqueSeatIds);
    const toRelease = ownHolds
      .filter((hold) => !selected.has(hold.seatId))
      .map((hold) => hold.id);
    if (toRelease.length > 0) {
      await tx.seatReservation.deleteMany({ where: { id: { in: toRelease } } });
    }

    // Blocking = any committed row (even the caller's own paid/pending seats)
    // OR another user's live hold. The caller's own soft holds pass through.
    const blocking = await tx.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: uniqueSeatIds },
        OR: [
          { bookingId: { not: null } },
          { AND: [{ expiresAt: { gt: now } }, { NOT: { userId } }] },
        ],
      },
      select: { seatId: true },
    });
    if (blocking.length > 0) {
      throw new AppException({
        code: ERROR_CODES.SEAT_TAKEN,
        message: 'Some selected seats are no longer available',
        status: HttpStatus.CONFLICT,
      });
    }

    for (const seatId of uniqueSeatIds) {
      await tx.seatReservation.upsert({
        where: { showtimeId_seatId: { showtimeId, seatId } },
        update: { userId, bookingId: null, expiresAt },
        create: { showtimeId, seatId, userId, expiresAt },
      });
    }

    return {
      seatIds: uniqueSeatIds,
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: SEAT_HOLD_TTL_SECONDS,
    };
  }

  /** Caller's live hold for the showtime (empty, never 404 — contract §4.7). */
  async getHold(userId: string, showtimeId: string) {
    const holds = await this.prisma.seatReservation.findMany({
      where: {
        showtimeId,
        userId,
        bookingId: null,
        expiresAt: { gt: new Date() },
      },
      select: { seatId: true, expiresAt: true },
      orderBy: { createdAt: 'asc' },
    });

    if (holds.length === 0) {
      return { seatIds: [], expiresAt: null };
    }

    return {
      seatIds: holds.map((h) => h.seatId),
      expiresAt: (holds[0].expiresAt ?? new Date()).toISOString(),
    };
  }

  /** Release the caller's holds for the showtime (contract §4.8). */
  async releaseHolds(userId: string, showtimeId: string) {
    const { count } = await this.prisma.seatReservation.deleteMany({
      where: { showtimeId, userId, bookingId: null },
    });
    return { released: count > 0 };
  }
}
