import {
  Injectable,
  Logger,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BookingsRepository } from './bookings.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { BOOKING_PAYMENT_WINDOW_SECONDS } from 'src/common/constants/booking';
import { isShowtimeInFuture } from 'src/common/utils/showtime-time';
import { Prisma } from 'src/generated/prisma/client';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SeatHoldsService } from '../seats/services/seat-holds.service';
import { SeatsService } from '../seats/services/seats.service';
import {
  BookingDetail,
  toBookingDetail,
} from './mappers/booking-detail.mapper';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly bookingsRepository: BookingsRepository,
    private readonly seatHoldsService: SeatHoldsService,
    private readonly seatsService: SeatsService,
  ) {}

  /**
   * Create booking (§4.9): server-priced, single tx (expire own pending →
   * validate → price from DB → booking rows → `SeatReservation @@unique`
   * arbiter vs double-sale). Redis outside tx: pre-check hint + post-commit
   * release only — Redis outage can't abort PG-authorised booking.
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

    // Pre-tx foreign-hold fail-fast (non-authoritative; Redis-down → log +
    // rely on unique constraint).
    const heldByOthers = new Set<string>();
    const owners = await this.seatHoldsService
      .getSeatHoldOwners(dto.showtimeId)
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
      const bookingId = await this.bookingsRepository.withTransaction(
        async (tx) => {
          const now = new Date();

          const ownPending =
            await this.bookingsRepository.findOwnPendingBooking(
              userId,
              dto.showtimeId,
              tx,
            );
          if (ownPending) {
            await this.bookingsRepository.expireBooking(ownPending.id, tx);
            await this.bookingsRepository.failPendingPaymentsForBooking(
              ownPending.id,
              tx,
            );
            await this.bookingsRepository.deleteReservationsForBooking(
              ownPending.id,
              tx,
            );
          }

          const showtime = await this.bookingsRepository.findShowtime(
            dto.showtimeId,
            tx,
          );
          if (!showtime) {
            throw new NotFoundException('Showtime not found');
          }
          if (!isShowtimeInFuture(showtime)) {
            throw new AppException({
              code: ERROR_CODES.INVALID_STATE,
              message: 'Showtime has already started',
              status: HttpStatus.CONFLICT,
            });
          }

          // Seats must belong to the showtime room
          const seats = await this.bookingsRepository.findSeatsInRoom(
            showtime.roomId,
            seatIds,
            tx,
          );
          if (seats.length !== seatIds.length) {
            throw new NotFoundException(
              'Some seats do not belong to this showtime',
            );
          }

          const blocking =
            await this.bookingsRepository.findCommittedReservations(
              dto.showtimeId,
              seatIds,
              tx,
            );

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

          const seatTotal = seats.reduce(
            (sum, seat) => sum + Number(seat.seatType.basePrice),
            0,
          );
          const comboPrices = await this.loadComboPrices(tx, dto.combos);
          const foodPrices = await this.loadFoodPrices(tx, dto.foods);
          const comboTotal = (dto.combos ?? []).reduce(
            (sum, combo) =>
              sum + (comboPrices.get(combo.comboId) ?? 0) * combo.quantity,
            0,
          );
          const foodTotal = (dto.foods ?? []).reduce(
            (sum, food) =>
              sum + (foodPrices.get(food.foodItemId) ?? 0) * food.quantity,
            0,
          );
          const totalPrice = seatTotal + comboTotal + foodTotal;

          const booking = await this.bookingsRepository.createBooking(
            {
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
            tx,
          );

          await this.bookingsRepository.createBookingSeats(
            seats.map((seat) => ({
              bookingId: booking.id,
              seatId: seat.id,
              price: Number(seat.seatType.basePrice),
            })),
            tx,
          );
          if (dto.combos && dto.combos.length > 0) {
            await this.bookingsRepository.createBookingCombos(
              dto.combos.map((combo) => ({
                bookingId: booking.id,
                comboId: combo.comboId,
                quantity: combo.quantity,
                price: comboPrices.get(combo.comboId) ?? 0,
              })),
              tx,
            );
          }
          if (dto.foods && dto.foods.length > 0) {
            await this.bookingsRepository.createBookingFoods(
              dto.foods.map((food) => ({
                bookingId: booking.id,
                foodItemId: food.foodItemId,
                quantity: food.quantity,
                price: foodPrices.get(food.foodItemId) ?? 0,
              })),
              tx,
            );
          }
          await this.bookingsRepository.createPendingPayment(
            {
              bookingId: booking.id,
              method: dto.paymentMethod,
              amount: totalPrice,
              status: 'pending',
            },
            tx,
          );

          await this.bookingsRepository.createSeatReservations(
            seatIds.map((seatId) => ({
              showtimeId: dto.showtimeId,
              seatId,
              userId,
              bookingId: booking.id,
            })),
            tx,
          );

          return booking.id;
        },
        { timeout: 20000, maxWait: 10000 },
      );

      // Post-commit hold release (best-effort — survivors expire, seats stay
      // blocked by reservation rows).
      await this.seatHoldsService
        .releaseBookedSeatsFromHold(userId, dto.showtimeId, seatIds)
        .catch((error: unknown) => {
          this.logger.warn(
            `Seat holds not released for booking ${bookingId}: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          );
        });

      return await this.getBookingDetail(bookingId, userId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        this.isSeatReservationConflict(error)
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

  /**
   * The seat-race arbiter is `SeatReservation @@unique([showtimeId, seatId])`.
   * Only that P2002 means double-sale; any other unique violation must fall
   * through to `PrismaExceptionFilter` instead of being mislabelled SEAT_TAKEN.
   */
  private isSeatReservationConflict(
    error: Prisma.PrismaClientKnownRequestError,
  ): boolean {
    const target = error.meta?.target;
    const fields = Array.isArray(target)
      ? target.join(',').toLowerCase()
      : typeof target === 'string'
        ? target.toLowerCase()
        : '';
    return fields.includes('showtimeid') && fields.includes('seatid');
  }

  /** Booking detail (contract §4.11) — ownership enforced, missing/foreign → 404. */
  async getBookingDetail(
    bookingId: string,
    userId: string,
  ): Promise<BookingDetail> {
    const booking = await this.bookingsRepository.findBookingDetail(bookingId);

    if (!booking || booking.userId !== userId) {
      // Never leak other users' bookings (contract §4.11)
      throw new NotFoundException('Booking not found');
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      booking.showtime.roomId,
      booking.seats.map((row) => row.seat.rowLabel),
    );

    return toBookingDetail(booking, segments);
  }

  /**
   * Expiry sweep (§5.3), every minute: pending past window → expired
   * (+payments→failed, seats freed). Holds expire via Redis TTL.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireOverduePendingBookings() {
    const now = new Date();

    const expiredBookings =
      await this.bookingsRepository.findExpiredPendingBookingIds(now);

    if (expiredBookings.length > 0) {
      const ids = expiredBookings.map((b) => b.id);
      await this.bookingsRepository.withTransaction(async (tx) => {
        await this.bookingsRepository.expireBookings(ids, tx);
        await this.bookingsRepository.failPendingPaymentsForBookings(ids, tx);
        await this.bookingsRepository.deleteReservationsForBookings(ids, tx);
      });
    }

    if (expiredBookings.length > 0) {
      this.logger.log(`cleanup: ${expiredBookings.length} expired bookings`);
    }
  }

  private async loadComboPrices(
    tx: Prisma.TransactionClient,
    combos?: { comboId: string; quantity: number }[],
  ): Promise<Map<string, number>> {
    if (!combos || combos.length === 0) return new Map();

    const uniqueIds = [...new Set(combos.map((c) => c.comboId))];
    const rows = await this.bookingsRepository.findComboPrices(uniqueIds, tx);
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Combo not found');
    }
    return new Map(rows.map((row) => [row.id, Number(row.price)]));
  }

  private async loadFoodPrices(
    tx: Prisma.TransactionClient,
    foods?: { foodItemId: string; quantity: number }[],
  ): Promise<Map<string, number>> {
    if (!foods || foods.length === 0) return new Map();

    const uniqueIds = [...new Set(foods.map((f) => f.foodItemId))];
    const rows = await this.bookingsRepository.findFoodPrices(uniqueIds, tx);
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Food item not found');
    }
    return new Map(rows.map((row) => [row.id, Number(row.price)]));
  }
}
