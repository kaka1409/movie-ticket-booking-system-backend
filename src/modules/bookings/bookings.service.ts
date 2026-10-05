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
import { buildSeatLabel, SeatSegmentRange } from 'src/common/utils/seat-label';
import { Prisma } from 'src/generated/prisma/client';
import { CreateBookingDto } from './dto/create-booking.dto';

export interface BookingDetail {
  id: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  expiresAt: string | null;
  transactionRef: string | null;
  payment: {
    method: string;
    status: string;
    reason: string | null;
  } | null;
  showtime: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    format: string;
    movie: {
      id: string;
      title: string;
      slug: string;
      posterUrl: string | null;
      duration: number | null;
      ageRating: string | null;
    };
    cinema: { id: string; name: string; address: string };
    room: { id: string; name: string };
  };
  seats: { id: string; label: string; type: string; price: number }[];
  combos: { id: string; name: string; quantity: number; price: number }[];
  foods: { id: string; name: string; quantity: number; price: number }[];
  contact: { name: string; email: string; phone: string } | null;
}

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create booking (contract §4.9) — server pricing, single transaction:
   * release own pending → validate → price from DB → insert booking rows →
   * convert soft holds into committed reservations.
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

    try {
      const bookingId = await this.prisma.$transaction(async (tx) => {
        const now = new Date();

        // 1. Lazy cleanup of stale holds for this showtime
        await tx.seatReservation.deleteMany({
          where: {
            showtimeId: dto.showtimeId,
            bookingId: null,
            expiresAt: { lte: now },
          },
        });

        // 2. Replace the caller's own pending booking for the same showtime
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

        // Conflict check: committed rows (any owner) + other users' live holds
        const blocking = await tx.seatReservation.findMany({
          where: {
            showtimeId: dto.showtimeId,
            seatId: { in: seatIds },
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

        // 6. Convert soft holds → committed reservations; create any missing
        await tx.seatReservation.updateMany({
          where: {
            showtimeId: dto.showtimeId,
            seatId: { in: seatIds },
            userId,
            bookingId: null,
          },
          data: { bookingId: booking.id, expiresAt: null },
        });
        const held = await tx.seatReservation.count({
          where: { bookingId: booking.id },
        });
        if (held < seatIds.length) {
          const existing = await tx.seatReservation.findMany({
            where: { bookingId: booking.id },
            select: { seatId: true },
          });
          const heldSet = new Set(existing.map((r) => r.seatId));
          const missing = seatIds.filter((id) => !heldSet.has(id));
          if (missing.length > 0) {
            await tx.seatReservation.createMany({
              data: missing.map((seatId) => ({
                showtimeId: dto.showtimeId,
                seatId,
                userId,
                bookingId: booking.id,
              })),
            });
          }
        }

        return booking.id;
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
      include: {
        payment: true,
        seats: { include: { seat: { include: { seatType: true } } } },
        combos: { include: { combo: true } },
        foods: { include: { foodItem: true } },
        showtime: {
          include: {
            movie: true,
            room: { include: { cinema: true } },
          },
        },
      },
    });

    if (!booking || booking.userId !== userId) {
      // Never leak other users' bookings (contract §4.11)
      throw new NotFoundException('Booking not found');
    }

    const segments = await this.loadSweetboxSegments(
      booking.showtime.roomId,
      booking.seats.map((row) => row.seat.rowLabel),
    );

    return {
      id: booking.id,
      status: booking.status,
      totalPrice: Number(booking.totalPrice),
      createdAt: booking.createdAt.toISOString(),
      expiresAt: booking.expiresAt ? booking.expiresAt.toISOString() : null,
      transactionRef: booking.payment?.transactionRef ?? null,
      payment: booking.payment
        ? {
            method: booking.payment.method,
            status: booking.payment.status,
            reason: booking.payment.reason ?? null,
          }
        : null,
      showtime: {
        id: booking.showtime.id,
        date: booking.showtime.date.toISOString().slice(0, 10),
        startTime: this.formatTime(booking.showtime.startTime),
        endTime: this.formatTime(booking.showtime.endTime),
        format: booking.showtime.format,
        movie: {
          id: booking.showtime.movie.id,
          title: booking.showtime.movie.title,
          slug: booking.showtime.movie.slug,
          posterUrl: booking.showtime.movie.posterUrl ?? null,
          duration: booking.showtime.movie.duration ?? null,
          ageRating: booking.showtime.movie.ageRating ?? null,
        },
        cinema: {
          id: booking.showtime.room.cinema.id,
          name: booking.showtime.room.cinema.name,
          address: booking.showtime.room.cinema.address,
        },
        room: {
          id: booking.showtime.room.id,
          name: booking.showtime.room.name,
        },
      },
      seats: booking.seats.map((row) => ({
        id: row.seat.id,
        label: buildSeatLabel(
          row.seat.rowLabel,
          row.seat.seatNumber,
          segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
        ),
        type: row.seat.seatType.name,
        price: Number(row.price),
      })),
      combos: booking.combos.map((row) => ({
        id: row.combo.id,
        name: row.combo.name,
        quantity: row.quantity,
        price: Number(row.combo.price),
      })),
      foods: booking.foods.map((row) => ({
        id: row.foodItem.id,
        name: row.foodItem.name,
        quantity: row.quantity,
        price: Number(row.foodItem.price),
      })),
      contact: booking.contactName
        ? {
            name: booking.contactName,
            email: booking.contactEmail ?? '',
            phone: booking.contactPhone ?? '',
          }
        : null,
    };
  }

  /**
   * Cleanup (contract §5.3), every minute:
   * 1. delete stale soft holds (TTL elapsed)
   * 2. expire pending bookings past the payment window and free their seats
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async cleanupExpired() {
    const now = new Date();

    const stale = await this.prisma.seatReservation.deleteMany({
      where: { bookingId: null, expiresAt: { lte: now } },
    });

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

    if (stale.count > 0 || expiredBookings.length > 0) {
      this.logger.log(
        `cleanup: ${stale.count} stale holds, ${expiredBookings.length} expired bookings`,
      );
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
    const [hours, minutes] = this.formatTime(showtime.startTime)
      .split(':')
      .map(Number);
    const start = new Date(showtime.date);
    start.setHours(hours, minutes, 0, 0);
    return start.getTime() > Date.now();
  }

  /** Same format as showtimes service (`formatTime`) → "HH:mm" parity. */
  private formatTime(value: Date | string): string {
    if (typeof value === 'string') return value.slice(0, 5);

    const hours = String(value.getHours()).padStart(2, '0');
    const minutes = String(value.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}
