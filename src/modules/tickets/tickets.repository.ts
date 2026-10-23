import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import {
  TICKET_DETAIL_INCLUDE,
  TICKET_SUMMARY_INCLUDE,
} from './mappers/ticket.mapper';
import { CHECKIN_INCLUDE } from './mappers/checkin.mapper';
import type { DatabaseClient } from 'src/common/types/database-client.type';

/**
 * Upcoming/past split is done in-memory: DATE+TIME showtime-end is not
 * comparable in a Prisma `where`, and per-user sets are tiny, so a single
 * indexed query per tab + split beats raw SQL. Upcoming reads the owned set;
 * past additionally pulls in the tickets I transferred away.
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

  /**
   * Past list = what I own **plus** every ticket I transferred away (a settled
   * transfer moves `ownerId`, so the owned set no longer contains it). The
   * transferred-away arm rides `TicketTransfer @@index([senderId])`, and `some`
   * compiles to an `IN (subquery)` — a ticket matched by both arms still comes
   * back exactly once.
   */
  getTicketsForPast(viewerId: string) {
    return this.prisma.ticket.findMany({
      where: {
        OR: [
          { ownerId: viewerId },
          { transfers: { some: { senderId: viewerId, status: 'accepted' } } },
        ],
      },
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
            // `room.cinemaId` decides whether a move stays inside one cinema;
            // `seats[].price` + type are the snapshot a swap must match.
            showtime: { include: { room: { select: { cinemaId: true } } } },
            seats: {
              select: {
                seatId: true,
                price: true,
                seat: { select: { seatTypeId: true } },
              },
            },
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
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.update({ where: { id: ticketId }, data });
  }

  /**
   * Re-arm the QR of a ticket whose open transfer just lapsed. The `none` guard
   * matters: in the same instant the sender may have opened a *new* transfer
   * (the old row flipped non-pending) and that transfer owns the revoke. Under
   * READ COMMITTED Postgres re-checks the clause after waiting on the row lock,
   * so an unconditional clear could otherwise wipe a newer revoke.
   */
  clearTicketRevokeIfNoPendingTransfer(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.updateMany({
      where: {
        id: ticketId,
        status: 'active',
        revokedAt: { not: null },
        transfers: { none: { status: 'pending' } },
      },
      data: { revokedAt: null },
    });
  }

  // ── Check-in ────────────────────────────────────────────────────────────
  /** Gate preamble: everything the staff response needs in one query. */
  getTicketForCheckin(ticketId: string) {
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

  /**
   * Sweep candidates. The date bound is widened by one day on purpose: the
   * `date` column is cinema wall-clock while `now` is a real instant, and the
   * DB session runs in UTC (see PrismaService) — near local midnight the two
   * can disagree by a day. The exact `showtimeEnd < now` check per row in the
   * service remains the real gate.
   */
  getActiveTicketsUpTo(date: Date) {
    const bound = new Date(date.getTime() + 24 * 3600_000);
    return this.prisma.ticket.findMany({
      where: {
        status: 'active',
        booking: { showtime: { date: { lte: bound } } },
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
  expireTickets(ids: string[], client: DatabaseClient = this.prisma) {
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
   *
   * The accept window closes an hour before the showtime starts, so the
   * per-minute `TicketTransferService.expireLapsedTransfers` normally gets
   * there first — this pass is the safety net for rows that outlived it
   * (e.g. the API was down across the cutoff).
   */
  expirePendingTransfersForTickets(
    ids: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { ticketId: { in: ids }, status: 'pending' },
      data: { status: 'expired' },
    });
  }

  // ── Transfer ────────────────────────────────────────────────────────────
  getUserByIdOrEmail(
    where: { id: string } | { email: string },
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.findUnique({ where, select: { id: true } });
  }

  /**
   * Lapsed-transfer sweep candidates: every still-open transfer on an `active`
   * ticket. The set is inherently tiny (≤1 per ticket, only while an offer is
   * open) and the partial index `ticket_transfer_one_pending_per_ticket` covers
   * `status = 'pending'` — so there is no date pre-filter to get wrong. The
   * per-row cutoff (`start - 1 h`) is evaluated by the caller, which is the one
   * place that knows the mutation-window policy.
   */
  getActivePendingTransfers(client: DatabaseClient = this.prisma) {
    return client.ticketTransfer.findMany({
      where: { status: 'pending', ticket: { status: 'active' } },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        ticket: {
          select: {
            id: true,
            booking: {
              select: {
                showtime: { select: { date: true, startTime: true } },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Conditional close: only a still-`pending` row flips, so a concurrent
   * accept/decline wins cleanly (the sweep reads `count === 0` and backs off)
   * and two API instances can run the same tick without double-notifying.
   */
  expireTransfer(transferId: string, client: DatabaseClient = this.prisma) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: 'pending' },
      data: { status: 'expired' },
    });
  }

  getPendingTransferByTicketId(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: { ticketId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Decision preamble — includes the showtime so accept can re-check the mutation window. */
  getTransferById(transferId: string, client: DatabaseClient = this.prisma) {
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
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.create({ data, include: { seats: true } });
  }

  updateTransfer(
    transferId: string,
    data: Prisma.TicketTransferUncheckedUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.update({
      where: { id: transferId },
      data,
    });
  }

  // ── Modify ──────────────────────────────────────────────────────────────
  /**
   * Same movie, same cinema, different showtime. Cinema is fixed at purchase:
   * crossing it is a new order, not a modification.
   */
  getEligibleShowtimes(
    movieId: string,
    excludeShowtimeId: string,
    cinemaId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.showtime.findMany({
      where: { movieId, id: { not: excludeShowtimeId }, room: { cinemaId } },
      include: { room: { include: { cinema: true } } },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  getShowtimeForModify(
    showtimeId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.showtime.findUnique({
      where: { id: showtimeId },
      select: {
        id: true,
        movieId: true,
        roomId: true,
        date: true,
        startTime: true,
        room: { select: { cinemaId: true } },
      },
    });
  }

  /** Pre-check for the friendly 409; the unique `ticket_id` insert below is the real arbiter. */
  getTicketModificationByTicketId(
    ticketId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketModification.findUnique({
      where: { ticketId },
      select: { id: true },
    });
  }

  createTicketModification(
    data: Prisma.TicketModificationUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketModification.create({ data });
  }

  getSeatsInRoom(
    roomId: string,
    seatIds: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seat.findMany({
      where: { roomId, id: { in: seatIds } },
      select: { id: true, seatTypeId: true },
    });
  }

  getBlockingReservations(
    showtimeId: string,
    seatIds: string[],
    excludeBookingId: string,
    client: DatabaseClient = this.prisma,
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

  deleteBookingSeats(bookingId: string, client: DatabaseClient = this.prisma) {
    return client.bookingSeat.deleteMany({ where: { bookingId } });
  }

  createBookingSeats(
    data: Prisma.BookingSeatCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.bookingSeat.createMany({ data });
  }

  getLatestBookingPayment(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, method: true },
    });
  }

  createRefund(
    data: Prisma.RefundUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refund.create({ data });
  }

  deleteSeatReservations(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.deleteMany({ where: { bookingId } });
  }

  createSeatReservations(
    data: Prisma.SeatReservationCreateManyInput[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.createMany({ data });
  }

  updateBooking(
    bookingId: string,
    data: Prisma.BookingUncheckedUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.update({ where: { id: bookingId }, data });
  }
}
