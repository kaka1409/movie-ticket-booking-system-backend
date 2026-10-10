import {
  Injectable,
  Logger,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { BOOKING_PAYMENT_WINDOW_SECONDS } from 'src/common/constants/booking';
import { SeatSegmentRange } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import { Prisma } from 'src/generated/prisma/client';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SeatHoldsService } from '../seats/seat-holds.service';
import {
  BookingDetail,
  BOOKING_DETAIL_INCLUDE,
  toBookingDetail,
} from './booking-detail.mapper';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly seatHoldsService: SeatHoldsService,
  ) {}

  /**
   * Create booking (contract §4.9) — server pricing, single transaction:
   * expire own pending → validate → price from DB → insert booking rows →
   * committed `SeatReservation` rows (the `@@unique([showtimeId, seatId])`
   * constraint is what actually prevents a double sale).
   *
   * Redis is deliberately **outside** the transaction: it is a read-only
   * fail-fast hint beforehand, and a best-effort hold release afterwards. A
   * Redis outage therefore cannot abort or roll back a booking that
   * PostgreSQL has already authorised.
   */
  async createBooking(
    userId: string,
    dto: CreateBookingDto,
  ): Promise<BookingDetail> {
    const seatIds = [...new Set(dto.seatIds)];
    if (seatIds.length !== dto.seatIds.length) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Duplicate seat ids in request',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    // Pre-transaction: someone else's live hold → fail fast with SEAT_TAKEN.
    // Non-authoritative and safe to skip — if Redis is down the insert still
    // cannot double-sell (unique constraint), so we log and carry on.
    const heldByOthers = new Set<string>();
    const owners = await this.seatHoldsService
      .getOwners(dto.showtimeId)
      .catch((error: unknown) => {
        this.logger.warn(
          `Redis hold check skipped for showtime ${dto.showtimeId}: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
        return new Map<string, string>();
      });
    for (const [seatId, owner] of owners) {
      if (owner !== userId) heldByOthers.add(seatId);
    }

    try {
      const bookingId = await this.prisma.$transaction(async (tx) => {
        const now = new Date();

        // 1. Replace the caller's own pending booking for the same showtime
        const ownPending = await tx.booking.findFirst({
          where: { userId, showtimeId: dto.showtimeId, status: 'pending' },
          select: { id: true },
        });
        if (ownPending) {
          await tx.booking.update({
            where: { id: ownPending.id },
            data: { status: 'expired' },
          });
          await tx.payment.updateMany({
            where: { bookingId: ownPending.id, status: 'pending' },
            data: { status: 'failed' },
          });
          await tx.seatReservation.deleteMany({
            where: { bookingId: ownPending.id },
          });
        }

        // 3. Validate showtime
        const showtime = await tx.showtime.findUnique({
          where: { id: dto.showtimeId },
          select: { id: true, roomId: true, date: true, startTime: true },
        });
        if (!showtime) {
          throw new NotFoundException('Showtime not found');
        }
        if (!this.isShowtimeFuture(showtime)) {
          throw new AppException({
            code: ERROR_CODES.INVALID_STATE,
            message: 'Showtime has already started',
            status: HttpStatus.CONFLICT,
          });
        }

        // Seats must belong to the showtime room
        const seats = await tx.seat.findMany({
          where: { roomId: showtime.roomId, id: { in: seatIds } },
          include: { seatType: true },
        });
        if (seats.length !== seatIds.length) {
          throw new NotFoundException(
            'Some seats do not belong to this showtime',
          );
        }

        // Conflict check. `heldByOthers` is the live-hold snapshot taken
        // outside this transaction (Redis is never a write inside it);
        // committed rows are read here from PostgreSQL.
        const blocking = await tx.seatReservation.findMany({
          where: {
            showtimeId: dto.showtimeId,
            seatId: { in: seatIds },
            bookingId: { not: null },
          },
          select: { seatId: true },
        });

        const allBlocked = new Set([
          ...heldByOthers,
          ...blocking.map((r) => r.seatId),
        ]);

        if (allBlocked.size > 0) {
          throw new AppException({
            code: ERROR_CODES.SEAT_TAKEN,
            message: 'Some selected seats are no longer available',
            status: HttpStatus.CONFLICT,
          });
        }

        // 4. Server-side pricing (client totals are ignored)
        const seatTotal = seats.reduce(
          (sum, seat) => sum + Number(seat.seatType.basePrice),
          0,
        );
        const comboTotal = await this.priceCombos(tx, dto.combos);
        const foodTotal = await this.priceFoods(tx, dto.foods);
        const totalPrice = seatTotal + comboTotal + foodTotal;

        // 5. Insert booking + snapshots + payment
        const booking = await tx.booking.create({
          data: {
            userId,
            showtimeId: dto.showtimeId,
            status: 'pending',
            totalPrice,
            contactName: dto.contact.name,
            contactPhone: dto.contact.phone,
            contactEmail: dto.contact.email,
            expiresAt: new Date(
              now.getTime() + BOOKING_PAYMENT_WINDOW_SECONDS * 1000,
            ),
          },
        });

        await tx.bookingSeat.createMany({
          data: seats.map((seat) => ({
            bookingId: booking.id,
            seatId: seat.id,
            price: Number(seat.seatType.basePrice),
          })),
        });
        if (dto.combos && dto.combos.length > 0) {
          await tx.bookingCombo.createMany({
            data: dto.combos.map((combo) => ({
              bookingId: booking.id,
              comboId: combo.comboId,
              quantity: combo.quantity,
            })),
          });
        }
        if (dto.foods && dto.foods.length > 0) {
          await tx.bookingFood.createMany({
            data: dto.foods.map((food) => ({
              bookingId: booking.id,
              foodItemId: food.foodItemId,
              quantity: food.quantity,
            })),
          });
        }
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            method: dto.paymentMethod,
            amount: totalPrice,
            status: 'pending',
          },
        });

        // 6. Create seat reservations — `@@unique([showtimeId, seatId])` is
        //    what makes a lost race land as P2002 → 409 (handled below).
        await tx.seatReservation.createMany({
          data: seatIds.map((seatId) => ({
            showtimeId: dto.showtimeId,
            seatId,
            userId,
            bookingId: booking.id,
          })),
        });

        return booking.id;
      });

      // Post-commit: hand the soft holds back to Redis. Best-effort — a key
      // that survives this would simply expire, and the seats remain blocked
      // by the reservation rows either way.
      await this.seatHoldsService
        .releaseSeats(userId, dto.showtimeId, seatIds)
        .catch((error: unknown) => {
          this.logger.warn(
            `Seat holds not released for booking ${bookingId}: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          );
        });

      return await this.getBookingDetail(bookingId, userId);
    } catch (error) {
      // Race: seat grabbed between conflict check and insert (unique violation)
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

  /** Booking detail (contract §4.11) — ownership enforced, missing/foreign → 404. */
  async getBookingDetail(
    bookingId: string,
    userId: string,
  ): Promise<BookingDetail> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_DETAIL_INCLUDE,
    });

    if (!booking || booking.userId !== userId) {
      // Never leak other users' bookings (contract §4.11)
      throw new NotFoundException('Booking not found');
    }

    const segments = await this.loadSweetboxSegments(
      booking.showtime.roomId,
      booking.seats.map((row) => row.seat.rowLabel),
    );

    return toBookingDetail(booking, segments);
  }

  /**
   * Cleanup (contract §5.3), every minute:
   * 1. expire pending bookings past the payment window and free their seats
   * Note: stale soft holds are automatically cleaned by Redis TTL
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async cleanupExpired() {
    const now = new Date();

    const expiredBookings = await this.prisma.booking.findMany({
      where: { status: 'pending', expiresAt: { lte: now } },
      select: { id: true },
    });

    if (expiredBookings.length > 0) {
      const ids = expiredBookings.map((b) => b.id);
      await this.prisma.$transaction([
        this.prisma.booking.updateMany({
          where: { id: { in: ids } },
          data: { status: 'expired' },
        }),
        this.prisma.payment.updateMany({
          where: { bookingId: { in: ids }, status: 'pending' },
          data: { status: 'failed' },
        }),
        this.prisma.seatReservation.deleteMany({
          where: { bookingId: { in: ids } },
        }),
      ]);
    }

    if (expiredBookings.length > 0) {
      this.logger.log(`cleanup: ${expiredBookings.length} expired bookings`);
    }
  }

  private async priceCombos(
    tx: Prisma.TransactionClient,
    combos?: { comboId: string; quantity: number }[],
  ): Promise<number> {
    if (!combos || combos.length === 0) return 0;

    const uniqueIds = [...new Set(combos.map((c) => c.comboId))];
    const rows = await tx.combo.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, price: true },
    });
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Combo not found');
    }
    const priceById = new Map(rows.map((row) => [row.id, Number(row.price)]));
    return combos.reduce(
      (sum, combo) =>
        sum + (priceById.get(combo.comboId) ?? 0) * combo.quantity,
      0,
    );
  }

  private async priceFoods(
    tx: Prisma.TransactionClient,
    foods?: { foodItemId: string; quantity: number }[],
  ): Promise<number> {
    if (!foods || foods.length === 0) return 0;

    const uniqueIds = [...new Set(foods.map((f) => f.foodItemId))];
    const rows = await tx.foodItem.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, price: true },
    });
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Food item not found');
    }
    const priceById = new Map(rows.map((row) => [row.id, Number(row.price)]));
    return foods.reduce(
      (sum, food) =>
        sum + (priceById.get(food.foodItemId) ?? 0) * food.quantity,
      0,
    );
  }

  /** Sweetbox seat → its config segment, for label building (parity §4.1). */
  private async loadSweetboxSegments(roomId: string, rowLabels: string[]) {
    const labels = [...new Set(rowLabels)];
    const configs = await this.prisma.roomSeatConfig.findMany({
      where: { roomId, rowLabel: { in: labels } },
      include: { seatType: true },
    });

    const segments = new Map<string, SeatSegmentRange>();
    for (const config of configs) {
      if (config.seatType.name !== 'SweetBox') continue;
      for (let n = config.segmentStart; n <= config.segmentEnd; n++) {
        segments.set(`${config.rowLabel}-${n}`, {
          segmentStart: config.segmentStart,
          segmentEnd: config.segmentEnd,
        });
      }
    }
    return segments;
  }

  private isShowtimeFuture(showtime: { date: Date; startTime: Date }): boolean {
    const [hours, minutes] = formatTime(showtime.startTime)
      .split(':')
      .map(Number);
    const start = new Date(showtime.date);
    start.setHours(hours, minutes, 0, 0);
    return start.getTime() > Date.now();
  }
}
