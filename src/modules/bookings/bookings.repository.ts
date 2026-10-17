import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import { BOOKING_DETAIL_INCLUDE } from './mappers/booking-detail.mapper';

/** Any Prisma client — the global one or a transaction client. */
type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Service-owned transaction boundary: the callback gets a client to pass
   * down. `options` override Prisma's defaults (timeout 5 s / maxWait 2 s) —
   * `createBooking` raises them because the write set is large.
   */
  withTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { maxWait?: number; timeout?: number },
  ): Promise<T> {
    return this.prisma.$transaction(fn, options);
  }

  findBookingDetail(bookingId: string) {
    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_DETAIL_INCLUDE,
    });
  }

  findOwnPendingBooking(
    userId: string,
    showtimeId: string,
    client: Db = this.prisma,
  ) {
    return client.booking.findFirst({
      where: { userId, showtimeId, status: 'pending' },
      select: { id: true },
    });
  }

  expireBooking(bookingId: string, client: Db = this.prisma) {
    return client.booking.update({
      where: { id: bookingId },
      data: { status: 'expired' },
    });
  }

  failPendingPaymentsForBooking(bookingId: string, client: Db = this.prisma) {
    return client.payment.updateMany({
      where: { bookingId, status: 'pending' },
      data: { status: 'failed' },
    });
  }

  deleteReservationsForBooking(bookingId: string, client: Db = this.prisma) {
    return client.seatReservation.deleteMany({ where: { bookingId } });
  }

  findShowtime(showtimeId: string, client: Db = this.prisma) {
    return client.showtime.findUnique({
      where: { id: showtimeId },
      select: { id: true, roomId: true, date: true, startTime: true },
    });
  }

  findSeatsInRoom(roomId: string, seatIds: string[], client: Db = this.prisma) {
    return client.seat.findMany({
      where: { roomId, id: { in: seatIds } },
      include: { seatType: true },
    });
  }

  findCommittedReservations(
    showtimeId: string,
    seatIds: string[],
    client: Db = this.prisma,
  ) {
    return client.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
      },
      select: { seatId: true },
    });
  }

  findComboPrices(comboIds: string[], client: Db = this.prisma) {
    return client.combo.findMany({
      where: { id: { in: comboIds } },
      select: { id: true, price: true },
    });
  }

  findFoodPrices(foodItemIds: string[], client: Db = this.prisma) {
    return client.foodItem.findMany({
      where: { id: { in: foodItemIds } },
      select: { id: true, price: true },
    });
  }

  createBooking(
    data: Prisma.BookingUncheckedCreateInput,
    client: Db = this.prisma,
  ) {
    return client.booking.create({ data });
  }

  createBookingSeats(
    data: Prisma.BookingSeatCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.bookingSeat.createMany({ data });
  }

  createBookingCombos(
    data: Prisma.BookingComboCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.bookingCombo.createMany({ data });
  }

  createBookingFoods(
    data: Prisma.BookingFoodCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.bookingFood.createMany({ data });
  }

  createPendingPayment(
    data: Prisma.PaymentUncheckedCreateInput,
    client: Db = this.prisma,
  ) {
    return client.payment.create({ data });
  }

  createSeatReservations(
    data: Prisma.SeatReservationCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.seatReservation.createMany({ data });
  }

  findExpiredPendingBookingIds(now: Date) {
    return this.prisma.booking.findMany({
      where: { status: 'pending', expiresAt: { lte: now } },
      select: { id: true },
    });
  }

  expireBookings(ids: string[], client: Db = this.prisma) {
    return client.booking.updateMany({
      where: { id: { in: ids } },
      data: { status: 'expired' },
    });
  }

  failPendingPaymentsForBookings(ids: string[], client: Db = this.prisma) {
    return client.payment.updateMany({
      where: { bookingId: { in: ids }, status: 'pending' },
      data: { status: 'failed' },
    });
  }

  deleteReservationsForBookings(ids: string[], client: Db = this.prisma) {
    return client.seatReservation.deleteMany({
      where: { bookingId: { in: ids } },
    });
  }
}
