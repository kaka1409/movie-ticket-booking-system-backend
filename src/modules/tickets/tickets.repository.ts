import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import {
  TICKET_DETAIL_INCLUDE,
  TICKET_SUMMARY_INCLUDE,
} from './mappers/ticket.mapper';
import { CHECKIN_INCLUDE } from './mappers/checkin.mapper';

/** Any Prisma client — the global one or a transaction client. */
type Db = Prisma.TransactionClient | PrismaService;

/**
 * Upcoming/past split is done in-memory: DATE+TIME showtime-end is not
 * comparable in a Prisma `where`, and per-owner sets are tiny, so one
 * `@@index([ownerId, status])` query + split beats raw SQL.
 */
@Injectable()
export class TicketsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  // ── Listing / detail / mutation baseline ────────────────────────────────
  getTicketsByOwnerId(ownerId: string) {
    return this.prisma.ticket.findMany({
      where: { ownerId },
      include: TICKET_SUMMARY_INCLUDE,
      orderBy: { issuedAt: 'desc' },
    });
  }

  getTicketDetail(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: TICKET_DETAIL_INCLUDE,
    });
  }

  getTicketForMutation(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        booking: {
          include: {
            showtime: true,
            seats: { select: { seatId: true } },
          },
        },
        transfers: {
          where: { status: 'pending' },
          select: { id: true },
        },
      },
    });
  }

  updateTicket(
    ticketId: string,
    data: Prisma.TicketUncheckedUpdateInput,
    client: Db = this.prisma,
  ) {
    return client.ticket.update({ where: { id: ticketId }, data });
  }

  // ── Check-in ────────────────────────────────────────────────────────────
  /** Gate preamble: everything the staff response needs in one query. */
  findTicketForCheckin(ticketId: string) {
    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: CHECKIN_INCLUDE,
    });
  }

  /**
   * Conditional write — the DB decides the race, not a read-then-write. A
   * scan that loses to another scan (or to the expiry sweep) matches 0 rows.
   */
  markTicketUsed(ticketId: string, usedAt: Date) {
    return this.prisma.ticket.updateMany({
      where: { id: ticketId, status: 'active', revokedAt: null },
      data: { status: 'used', usedAt },
    });
  }

  /** Sweep candidates — only showtimes dated today or earlier can have ended. */
  findActiveTicketsUpTo(date: Date) {
    return this.prisma.ticket.findMany({
      where: {
        status: 'active',
        booking: { showtime: { date: { lte: date } } },
      },
      select: {
        id: true,
        booking: {
          select: {
            showtime: {
              select: { date: true, startTime: true, endTime: true },
            },
          },
        },
      },
    });
  }

  /** `status: 'active'` in the filter keeps a concurrent check-in's `used` intact. */
  expireTickets(ids: string[], client: Db = this.prisma) {
    return client.ticket.updateMany({
      where: { id: { in: ids }, status: 'active' },
      data: { status: 'expired' },
    });
  }

  /**
   * The showtime of an expired ticket is over, so every open transfer on it is
   * dead too. Without this the row stays `pending` forever: the badge keeps
   * claiming a transfer in flight and the detail panel offers an offer nobody
   * can accept any more (`requireModificationWindow` rejects it).
   */
  cancelPendingTransfersForTickets(ids: string[], client: Db = this.prisma) {
    return client.ticketTransfer.updateMany({
      where: { ticketId: { in: ids }, status: 'pending' },
      data: { status: 'cancelled' },
    });
  }

  // ── Transfer ────────────────────────────────────────────────────────────
  findUserByIdOrEmail(
    where: { id: string } | { email: string },
    client: Db = this.prisma,
  ) {
    return client.user.findUnique({ where, select: { id: true } });
  }

  findPendingTransferByTicketId(ticketId: string, client: Db = this.prisma) {
    return client.ticketTransfer.findFirst({
      where: { ticketId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Decision preamble — includes the showtime so accept can re-check the mutation window. */
  findTransferById(transferId: string, client: Db = this.prisma) {
    return client.ticketTransfer.findUnique({
      where: { id: transferId },
      include: {
        ticket: {
          include: { booking: { include: { showtime: true } } },
        },
      },
    });
  }

  createTransfer(
    data: Prisma.TicketTransferCreateInput,
    client: Db = this.prisma,
  ) {
    return client.ticketTransfer.create({ data, include: { seats: true } });
  }

  updateTransfer(
    transferId: string,
    data: Prisma.TicketTransferUncheckedUpdateInput,
    client: Db = this.prisma,
  ) {
    return client.ticketTransfer.update({
      where: { id: transferId },
      data,
    });
  }

  // ── Modify ──────────────────────────────────────────────────────────────
  findEligibleShowtimes(
    movieId: string,
    excludeShowtimeId: string,
    client: Db = this.prisma,
  ) {
    return client.showtime.findMany({
      where: { movieId, id: { not: excludeShowtimeId } },
      include: { room: { include: { cinema: true } } },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  findShowtimeForModify(showtimeId: string, client: Db = this.prisma) {
    return client.showtime.findUnique({
      where: { id: showtimeId },
      select: {
        id: true,
        movieId: true,
        roomId: true,
        date: true,
        startTime: true,
      },
    });
  }

  findSeatsInRoom(roomId: string, seatIds: string[], client: Db = this.prisma) {
    return client.seat.findMany({
      where: { roomId, id: { in: seatIds } },
      include: { seatType: true },
    });
  }

  findBlockingReservations(
    showtimeId: string,
    seatIds: string[],
    excludeBookingId: string,
    client: Db = this.prisma,
  ) {
    return client.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
        bookingId: { not: excludeBookingId },
      },
      select: { seatId: true },
    });
  }

  getBookingSeatSnapshotTotal(bookingId: string, client: Db = this.prisma) {
    return client.bookingSeat.findMany({
      where: { bookingId },
      select: { price: true },
    });
  }

  deleteBookingSeats(bookingId: string, client: Db = this.prisma) {
    return client.bookingSeat.deleteMany({ where: { bookingId } });
  }

  createBookingSeats(
    data: Prisma.BookingSeatCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.bookingSeat.createMany({ data });
  }

  findLatestBookingPayment(bookingId: string, client: Db = this.prisma) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, method: true },
    });
  }

  createPayment(
    data: Prisma.PaymentUncheckedCreateInput,
    client: Db = this.prisma,
  ) {
    return client.payment.create({ data });
  }

  createRefund(
    data: Prisma.RefundUncheckedCreateInput,
    client: Db = this.prisma,
  ) {
    return client.refund.create({ data });
  }

  deleteSeatReservations(bookingId: string, client: Db = this.prisma) {
    return client.seatReservation.deleteMany({ where: { bookingId } });
  }

  createSeatReservations(
    data: Prisma.SeatReservationCreateManyInput[],
    client: Db = this.prisma,
  ) {
    return client.seatReservation.createMany({ data });
  }

  updateBooking(
    bookingId: string,
    data: Prisma.BookingUncheckedUpdateInput,
    client: Db = this.prisma,
  ) {
    return client.booking.update({ where: { id: bookingId }, data });
  }
}
