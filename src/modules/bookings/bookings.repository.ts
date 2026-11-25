import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import { BOOKING_DETAIL_INCLUDE } from './mappers/booking-detail.mapper';
import {
  ADMIN_TRANSACTION_DETAIL_INCLUDE,
  ADMIN_TRANSACTION_INCLUDE,
} from './mappers/admin-transactions.mapper';
import type { AdminTransactionSortField } from './types/admin-transaction-sort.type';
import type { SortOrder } from 'src/common/types/sort-order.type';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import { inSeatLockOrder } from 'src/common/utils/seat-lock-order.util';

@Injectable()
export class BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Service-owned transaction boundary: the callback gets a client to pass
   * down. `options` override Prisma's defaults (timeout 5 s / maxWait 2 s) —
   * `createBooking` raises them because the write set is large.
   */
  withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
    options?: { maxWait?: number; timeout?: number },
  ): Promise<T> {
    return this.prisma.$transaction(fn, options);
  }

  getBookingDetail(bookingId: string) {
    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_DETAIL_INCLUDE,
    });
  }

  getOwnPendingBooking(
    userId: string,
    showtimeId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.findFirst({
      where: { userId, showtimeId, status: 'pending' },
      select: { id: true },
    });
  }

  getBookingStatus(bookingId: string, client: DatabaseClient = this.prisma) {
    return client.booking.findUnique({
      where: { id: bookingId },
      select: { status: true },
    });
  }

  /**
   * Decide inside the WHERE clause, never read-then-write: a booking that has
   * just been paid no longer matches (status 'paid') → count 0 → callers must
   * back off and leave its payment row + seat reservations untouched.
   */
  expireBookingIfPending(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.updateMany({
      where: { id: bookingId, status: 'pending' },
      data: { status: 'expired' },
    });
  }

  /**
   * A closed window is not a provider decline: the attempt never reached a
   * gateway outcome, so it is `expired` and `reason` stays empty. Scoped to
   * `kind = 'booking'` so a transfer charge sharing the same booking row (the
   * ticket's original order) is never swept by the booking's own deadline.
   */
  expirePendingPaymentsForBooking(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { bookingId, kind: 'booking', status: 'pending' },
      data: { status: 'expired', reason: null },
    });
  }

  deleteReservationsForBooking(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.deleteMany({ where: { bookingId } });
  }

  getShowtime(showtimeId: string, client: DatabaseClient = this.prisma) {
    return client.showtime.findUnique({
      where: { id: showtimeId },
      select: { id: true, roomId: true, date: true, startTime: true },
    });
  }

  getSeatsInRoom(
    roomId: string,
    seatIds: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seat.findMany({
      where: { roomId, id: { in: seatIds } },
      include: { seatType: true },
    });
  }

  getCommittedReservations(
    showtimeId: string,
    seatIds: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
      },
      select: { seatId: true },
    });
  }

  getComboPrices(comboIds: string[], client: DatabaseClient = this.prisma) {
    return client.combo.findMany({
      where: { id: { in: comboIds } },
      select: { id: true, price: true },
    });
  }

  getFoodPrices(foodItemIds: string[], client: DatabaseClient = this.prisma) {
    return client.foodItem.findMany({
      where: { id: { in: foodItemIds } },
      select: { id: true, price: true },
    });
  }

  createBooking(
    data: Prisma.BookingUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.create({ data });
  }

  createBookingSeats(
    data: Prisma.BookingSeatCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.bookingSeat.createMany({ data });
  }

  createBookingCombos(
    data: Prisma.BookingComboCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.bookingCombo.createMany({ data });
  }

  createBookingFoods(
    data: Prisma.BookingFoodCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.bookingFood.createMany({ data });
  }

  createPendingPayment(
    data: Prisma.PaymentUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.create({ data });
  }

  createSeatReservations(
    data: Prisma.SeatReservationCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    // Insert order IS lock order — see `inSeatLockOrder`.
    return client.seatReservation.createMany({ data: inSeatLockOrder(data) });
  }

  getExpiredPendingBookingIds(now: Date) {
    return this.prisma.booking.findMany({
      where: { status: 'pending', expiresAt: { lte: now } },
      // The movie travels with the candidate so the sweep can word one notice
      // per row without an extra read in the loop.
      select: {
        id: true,
        userId: true,
        showtime: {
          select: { movie: { select: { title: true, slug: true } } },
        },
      },
    });
  }

  // ── Admin transactions ────────────────────────────────────────

  getAdminTransactions(params: {
    where: Prisma.BookingWhereInput;
    skip: number;
    take: number;
    sort?: AdminTransactionSortField;
    dir?: SortOrder;
  }) {
    return this.prisma.booking.findMany({
      where: params.where,
      include: ADMIN_TRANSACTION_INCLUDE,
      orderBy: this.buildAdminTransactionOrderBy(params.sort, params.dir),
      skip: params.skip,
      take: params.take,
    });
  }

  /**
   * `showtimeDate` walks the to-one `showtime` relation (wall-clock date then
   * start time); the CSV export keeps the default `createdAt desc` order.
   */
  private buildAdminTransactionOrderBy(
    sort: AdminTransactionSortField | undefined,
    dir: SortOrder = 'desc',
  ): Prisma.BookingOrderByWithRelationInput[] {
    // No `sort` means the historical default — `dir` alone must not flip it.
    const primary: Prisma.BookingOrderByWithRelationInput[] =
      sort === undefined
        ? [{ createdAt: 'desc' }]
        : sort === 'totalPrice'
          ? [{ totalPrice: dir }]
          : sort === 'status'
            ? [{ status: dir }]
            : sort === 'showtimeDate'
              ? [{ showtime: { date: dir } }, { showtime: { startTime: dir } }]
              : [{ createdAt: dir }];

    const tiebreak: Prisma.BookingOrderByWithRelationInput[] = primary.some(
      (entry) => 'createdAt' in entry,
    )
      ? [{ id: 'desc' }]
      : [{ createdAt: 'desc' }, { id: 'desc' }];
    return [...primary, ...tiebreak];
  }

  countAdminTransactions(where: Prisma.BookingWhereInput) {
    return this.prisma.booking.count({ where });
  }

  /** Admin detail: every payment kind + refunds + ticket, never the QR credential. */
  getAdminTransactionDetail(id: string) {
    return this.prisma.booking.findUnique({
      where: { id },
      include: ADMIN_TRANSACTION_DETAIL_INCLUDE,
    });
  }

  /**
   * Cancel preamble: status + the movie (for the notice) + the ticket id, so
   * the service can route a paid order into the ticket refund path.
   */
  getBookingForAdminCancel(id: string) {
    return this.prisma.booking.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        userId: true,
        ticket: { select: { id: true } },
        showtime: {
          select: { movie: { select: { title: true, slug: true } } },
        },
      },
    });
  }
}
