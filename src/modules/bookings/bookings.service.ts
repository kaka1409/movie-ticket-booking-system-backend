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
import { formatTime } from 'src/common/utils/format-time';
import { Prisma } from 'src/generated/prisma/client';
import { CreateBookingDto } from './dto/create-booking.dto';
import { AdminGetTransactionsDto } from './dto/admin-get-transactions.dto';
import { SeatHoldsService } from '../seats/services/seat-holds.service';
import { SeatsService } from '../seats/services/seats.service';
import { SweetboxPolicy } from '../seats/services/sweetbox-policy';
import { NotificationsService } from '../notifications/notifications.service';
import type { DeliveredNotice } from '../notifications/interfaces/delivered-notice.interface';
import { TicketRefundService } from '../tickets/services/ticket-refund.service';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import type { BookingDetail } from './interfaces/booking-detail.interface';
import type { AdminTransactionDetail } from './interfaces/admin-transaction-detail.interface';
import type { AdminTransactionSummary } from './interfaces/admin-transaction.interface';
import { toBookingDetail } from './mappers/booking-detail.mapper';
import {
  toAdminTransactionDetail,
  toAdminTransactionSummary,
} from './mappers/admin-transactions.mapper';
import { toDateKey } from 'src/common/utils/date-key.util';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly bookingsRepository: BookingsRepository,
    private readonly seatHoldsService: SeatHoldsService,
    private readonly seatsService: SeatsService,
    private readonly sweetboxPolicy: SweetboxPolicy,
    private readonly notificationsService: NotificationsService,
    private readonly ticketRefundService: TicketRefundService,
    private readonly redisLock: RedisLockService,
  ) {}

  /**
   * Create booking (§4.9): server-priced, single transaction (expire own pending →
   * validate → price from DB → booking rows → `SeatReservation @@unique`
   * arbiter vs double-sale). Redis outside the transaction: pre-check hint + post-commit
   * release only — Redis outage can't abort PG-authorised booking.
   */
  async createBooking(
    userId: string,
    dto: CreateBookingDto,
  ): Promise<BookingDetail> {
    // The client's order is preserved by `Set`, then sorted so concurrent
    // bookings with the same seats take their row locks in one order.
    const seatIds = [...new Set(dto.seatIds)].sort();
    if (seatIds.length !== dto.seatIds.length) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Duplicate seat ids in request',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    // Pre-transaction foreign-hold fail-fast (non-authoritative; Redis-down → log +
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
        async (client) => {
          const now = new Date();

          const ownPending = await this.bookingsRepository.getOwnPendingBooking(
            userId,
            dto.showtimeId,
            client,
          );
          if (ownPending) {
            // Conditional replace: if the old booking was paid in the
            // meantime, its reservations are still live and deleting them
            // would double-sell the seats.
            const replaced =
              await this.bookingsRepository.expireBookingIfPending(
                ownPending.id,
                client,
              );
            if (replaced.count === 0) {
              const current = await this.bookingsRepository.getBookingStatus(
                ownPending.id,
                client,
              );
              if (current?.status === 'paid') {
                throw new AppException({
                  code: ERROR_CODES.INVALID_STATE,
                  message:
                    'This booking has already been paid — open it instead of booking again',
                  status: HttpStatus.CONFLICT,
                });
              }
              // Already expired: the sweep removed its reservations, so there
              // is nothing left to clean up.
            } else {
              await this.bookingsRepository.expirePendingPaymentsForBooking(
                ownPending.id,
                client,
              );
              await this.bookingsRepository.deleteReservationsForBooking(
                ownPending.id,
                client,
              );
            }
          }

          const showtime = await this.bookingsRepository.getShowtime(
            dto.showtimeId,
            client,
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
          const seats = await this.bookingsRepository.getSeatsInRoom(
            showtime.roomId,
            seatIds,
            client,
          );
          if (seats.length !== seatIds.length) {
            throw new NotFoundException(
              'Some seats do not belong to this showtime',
            );
          }

          // A SweetBox cell is sold as a pair — half a cell is not bookable.
          await this.sweetboxPolicy.assertComplete(showtime.roomId, seatIds);

          const blocking =
            await this.bookingsRepository.getCommittedReservations(
              dto.showtimeId,
              seatIds,
              client,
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
          const comboPrices = await this.loadComboPrices(client, dto.combos);
          const foodPrices = await this.loadFoodPrices(client, dto.foods);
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
            client,
          );

          await this.bookingsRepository.createBookingSeats(
            seats.map((seat) => ({
              bookingId: booking.id,
              seatId: seat.id,
              price: Number(seat.seatType.basePrice),
            })),
            client,
          );
          if (dto.combos && dto.combos.length > 0) {
            await this.bookingsRepository.createBookingCombos(
              dto.combos.map((combo) => ({
                bookingId: booking.id,
                comboId: combo.comboId,
                quantity: combo.quantity,
                price: comboPrices.get(combo.comboId) ?? 0,
              })),
              client,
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
              client,
            );
          }
          await this.bookingsRepository.createPendingPayment(
            {
              bookingId: booking.id,
              method: dto.paymentMethod,
              amount: totalPrice,
              status: 'pending',
            },
            client,
          );

          await this.bookingsRepository.createSeatReservations(
            seatIds.map((seatId) => ({
              showtimeId: dto.showtimeId,
              seatId,
              userId,
              bookingId: booking.id,
            })),
            client,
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
    const booking = await this.bookingsRepository.getBookingDetail(bookingId);

    if (!booking || booking.userId !== userId) {
      // Never leak other users' bookings (contract §4.11)
      throw new NotFoundException('Booking not found');
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      booking.showtime.roomId,
      booking.seats.map((row) => row.seat.rowLabel),
    );

    // `kind='transfer'` charges are the recipients' money, not the buyer's —
    // their refunds surface on the ticket detail, where the payer is the
    // viewer. Everything else on the order (booking charge, top-ups) is the
    // buyer's own.
    return toBookingDetail(
      booking,
      segments,
      booking.payments.filter((payment) => payment.kind !== 'transfer'),
    );
  }

  // ─── Admin transactions ───────────────────────────────────────

  /** Admin transaction table: bookings newest-first with payment + ticket state. */
  async getAdminTransactions(query: AdminGetTransactionsDto): Promise<{
    transactions: AdminTransactionSummary[];
    pagination: {
      total: number;
      totalPages: number;
      page: number;
      limit: number;
      hasNextPage: boolean;
    };
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.adminTransactionWhere(query);

    const [rows, total] = await Promise.all([
      this.bookingsRepository.getAdminTransactions({
        where,
        skip: (page - 1) * limit,
        take: limit,
        sort: query.sort,
        dir: query.dir,
      }),
      this.bookingsRepository.countAdminTransactions(where),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      transactions: rows.map(toAdminTransactionSummary),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  /** Admin detail — every payment kind + refunds + ticket, no owner scoping. */
  async getAdminTransactionDetail(
    bookingId: string,
  ): Promise<AdminTransactionDetail> {
    const booking =
      await this.bookingsRepository.getAdminTransactionDetail(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      booking.showtime.roomId,
      booking.seats.map((row) => row.seat.rowLabel),
    );

    return toAdminTransactionDetail(booking, segments);
  }

  /**
   * CSV export over the same filter as the table, capped so one request can
   * never stream the whole history. Fields are quoted defensively — contact
   * names are free text.
   */
  async exportAdminTransactionsCsv(
    query: AdminGetTransactionsDto,
  ): Promise<string> {
    const rows = await this.bookingsRepository.getAdminTransactions({
      where: this.adminTransactionWhere(query),
      skip: 0,
      take: 5000,
    });

    const header = [
      'id',
      'created_at',
      'booking_status',
      'customer_name',
      'customer_email',
      'contact_name',
      'contact_phone',
      'contact_email',
      'movie',
      'showtime_date',
      'start_time',
      'cinema',
      'room',
      'seat_count',
      'total_price',
      'payment_method',
      'payment_status',
      'payment_ref',
      'ticket_status',
      'ticket_used_at',
    ];

    const lines = rows.map((booking) => {
      const payment = booking.payments[0];
      const cells = [
        booking.id,
        booking.createdAt.toISOString(),
        booking.status,
        booking.user.fullname ?? '',
        booking.user.email,
        booking.contactName ?? '',
        booking.contactPhone ?? '',
        booking.contactEmail ?? '',
        booking.showtime.movie.title,
        toDateKey(booking.showtime.date),
        formatTime(booking.showtime.startTime),
        booking.showtime.room.cinema.name,
        booking.showtime.room.name,
        String(booking.seats.length),
        Number(booking.totalPrice).toFixed(2),
        payment?.method ?? '',
        payment?.status ?? '',
        payment?.transactionRef ?? '',
        booking.ticket?.status ?? '',
        booking.ticket?.usedAt ? booking.ticket.usedAt.toISOString() : '',
      ];
      return cells.map((cell) => csvCell(cell)).join(',');
    });

    return [header.join(','), ...lines].join('\n');
  }

  /**
   * Admin cancel. `pending` orders close like the expiry sweep (conditional
   * flip inside one transaction — a payment landing mid-cancel wins and the request is
   * re-read into the paid path). `paid` orders delegate to the ticket refund
   * flow, which already knows how to route the money (original order vs a
   * settled transfer) — the admin variant skips the owner/window checks.
   */
  async adminCancelBooking(
    bookingId: string,
    adminId: string,
    reason?: string,
  ): Promise<{
    bookingId: string;
    status: 'cancelled';
    refundStatus: 'processing' | 'none';
    refundAmount: number;
  }> {
    let booking =
      await this.bookingsRepository.getBookingForAdminCancel(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status === 'pending') {
      const closed = await this.bookingsRepository.withTransaction(
        async (client) => {
          const flipped = await this.bookingsRepository.expireBookingIfPending(
            bookingId,
            client,
          );
          if (flipped.count === 0) return false;
          await this.bookingsRepository.expirePendingPaymentsForBooking(
            bookingId,
            client,
          );
          await this.bookingsRepository.deleteReservationsForBooking(
            bookingId,
            client,
          );
          return true;
        },
      );
      if (closed) {
        void this.notificationsService.notifyBookingCancelled({
          userId: booking.userId,
          movieTitle: booking.showtime.movie.title,
          movieSlug: booking.showtime.movie.slug,
        });
        this.logger.log(
          `admin cancelled pending booking: booking=${bookingId} admin=${adminId}${reason ? ` reason=${reason}` : ''}`,
        );
        return {
          bookingId,
          status: 'cancelled',
          refundStatus: 'none',
          refundAmount: 0,
        };
      }
      // Lost the race to a payment capture — re-read and take the paid path.
      booking =
        await this.bookingsRepository.getBookingForAdminCancel(bookingId);
      if (!booking) {
        throw new NotFoundException('Booking not found');
      }
    }

    if (booking.status === 'paid') {
      if (!booking.ticket) {
        throw new AppException({
          code: ERROR_CODES.REFUND_NOT_ALLOWED,
          message: 'Paid booking has no ticket to refund against',
          status: HttpStatus.CONFLICT,
        });
      }
      const result = await this.ticketRefundService.adminCancelTicket(
        booking.ticket.id,
      );
      this.logger.log(
        `admin cancelled paid booking: booking=${bookingId} ticket=${booking.ticket.id} admin=${adminId}${reason ? ` reason=${reason}` : ''}`,
      );
      return {
        bookingId,
        status: 'cancelled',
        refundStatus: result.refundStatus,
        refundAmount: result.refundAmount,
      };
    }

    throw new AppException({
      code: ERROR_CODES.INVALID_STATE,
      message: `Booking is already ${booking.status}`,
      status: HttpStatus.CONFLICT,
    });
  }

  private adminTransactionWhere(
    query: AdminGetTransactionsDto,
  ): Prisma.BookingWhereInput {
    const where: Prisma.BookingWhereInput = {};

    if (query.status) where.status = query.status;

    const paymentFilter: Prisma.PaymentWhereInput = { kind: 'booking' };
    if (query.paymentStatus) paymentFilter.status = query.paymentStatus;
    if (query.paymentMethod) paymentFilter.method = query.paymentMethod;
    if (query.paymentStatus || query.paymentMethod) {
      where.payments = { some: paymentFilter };
    }

    if (query.dateFrom || query.dateTo) {
      where.showtime = {
        date: {
          ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
          ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
        },
      };
    }

    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { contactName: { contains: term, mode: 'insensitive' } },
        { contactEmail: { contains: term, mode: 'insensitive' } },
        { contactPhone: { contains: term, mode: 'insensitive' } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { user: { fullname: { contains: term, mode: 'insensitive' } } },
        {
          showtime: {
            movie: { title: { contains: term, mode: 'insensitive' } },
          },
        },
      ];
    }

    return where;
  }

  /**
   * Expiry sweep (§5.3), every minute: pending past window → expired
   * (+payments→expired, seats freed). One transaction per row: only the row
   * that actually flipped may free seats, so a booking paid in the race is
   * never expired with its reservations deleted. A failed row is retried on
   * the next tick. Holds expire via Redis TTL.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireOverduePendingBookings() {
    await this.redisLock.withLock(
      'cron:bookings:expire-overdue-pending',
      120_000, // 2 minutes TTL
      async () => {
        const now = new Date();

        const candidates =
          await this.bookingsRepository.getExpiredPendingBookingIds(now);
        if (candidates.length === 0) return;

        let expired = 0;
        const notices: DeliveredNotice[] = [];
        for (const booking of candidates) {
          const notice = await this.bookingsRepository.withTransaction(
            async (client) => {
              const flipped =
                await this.bookingsRepository.expireBookingIfPending(
                  booking.id,
                  client,
                );
              if (flipped.count === 0) return null;
              await this.bookingsRepository.expirePendingPaymentsForBooking(
                booking.id,
                client,
              );
              await this.bookingsRepository.deleteReservationsForBooking(
                booking.id,
                client,
              );
              // Only the row that actually flipped notifies: a booking paid in
              // the race keeps its seats and must never receive an "expired"
              // notice. The row commits with the seat release, so a crash
              // before the push below cannot lose it.
              return this.notificationsService.notifyBookingExpiredWithin(
                client,
                {
                  userId: booking.userId,
                  movieTitle: booking.showtime.movie.title,
                  movieSlug: booking.showtime.movie.slug,
                },
              );
            },
          );
          if (!notice) continue;

          expired++;
          notices.push(notice);
        }

        // Rows are durable by now; the entire sweep fans out in one batch.
        this.notificationsService.publishDelivered(notices);

        if (expired > 0) {
          this.logger.log(`cleanup: ${expired} expired bookings`);
        }
      },
    );
  }

  private async loadComboPrices(
    client: Prisma.TransactionClient,
    combos?: { comboId: string; quantity: number }[],
  ): Promise<Map<string, number>> {
    if (!combos || combos.length === 0) return new Map();

    const uniqueIds = [...new Set(combos.map((c) => c.comboId))];
    const rows = await this.bookingsRepository.getComboPrices(
      uniqueIds,
      client,
    );
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Combo not found');
    }
    return new Map(rows.map((row) => [row.id, Number(row.price)]));
  }

  private async loadFoodPrices(
    client: Prisma.TransactionClient,
    foods?: { foodItemId: string; quantity: number }[],
  ): Promise<Map<string, number>> {
    if (!foods || foods.length === 0) return new Map();

    const uniqueIds = [...new Set(foods.map((f) => f.foodItemId))];
    const rows = await this.bookingsRepository.getFoodPrices(uniqueIds, client);
    if (rows.length !== uniqueIds.length) {
      throw new NotFoundException('Food item not found');
    }
    return new Map(rows.map((row) => [row.id, Number(row.price)]));
  }
}

/** RFC-4180-lite: quote cells containing separators/quotes/newlines. */
function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
