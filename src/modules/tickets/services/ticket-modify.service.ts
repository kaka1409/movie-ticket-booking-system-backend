import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { Prisma } from 'src/generated/prisma/client';
import { ModifyTicketDto } from '../dto/modify-ticket.dto';
import { TicketsService } from './tickets.service';
import { getShowtimeStart } from '../mappers/ticket.mapper';

export interface ModifyResult {
  ticketId: string;
  showtimeId: string;
  seatIds: string[];
  oldTotal: number;
  newTotal: number;
  /** > 0 charged, < 0 refunded, 0 unchanged. */
  delta: number;
  refundStatus: 'none' | 'pending';
}

/**
 * Ticket modification — change showtime and/or seats after purchase.
 *
 * Seat identity is room-scoped, so a showtime change into a different room
 * requires new seats (the old ids are meaningless there); same-room changes
 * carry the seats over. Everything lands in one transaction: reservation
 * swap first (the `@@unique([showtimeId, seatId])` constraint is the
 * double-sale arbiter, P2002 → 409), then booking rows, then the money delta.
 */
@Injectable()
export class TicketModifyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ticketsService: TicketsService,
  ) {}

  /**
   * Showtimes this ticket can move to: same movie, a different row, starting
   * more than an hour out (so every returned option passes the modify guard).
   */
  async getEligibleShowtimes(ticketId: string, ownerId: string) {
    const ticket = await this.ticketsService.requireActiveOwned(
      ticketId,
      ownerId,
    );

    const earliest = new Date(Date.now() + CANCELLATION_WINDOW_SECONDS * 1000);
    const rows = await this.prisma.showtime.findMany({
      where: {
        movieId: ticket.booking.showtime.movieId,
        id: { not: ticket.booking.showtimeId },
      },
      include: {
        room: { include: { cinema: true } },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });

    // "Starts > 1h out" needs date+time math Prisma cannot express — filter
    // in memory over one movie's showtimes (small set, indexed by movieId).
    return rows
      .filter((row) => getShowtimeStart(row).getTime() > earliest.getTime())
      .map((row) => ({
        showtimeId: row.id,
        date: row.date.toISOString().slice(0, 10),
        startTime: row.startTime,
        endTime: row.endTime,
        format: row.format,
        cinema: { id: row.room.cinema.id, name: row.room.cinema.name },
        room: { id: row.room.id, name: row.room.name },
      }));
  }

  async modify(
    ticketId: string,
    ownerId: string,
    dto: ModifyTicketDto,
  ): Promise<ModifyResult> {
    const ticket = await this.ticketsService.requireActiveOwned(
      ticketId,
      ownerId,
    );
    this.requireMutationWindow(ticket.booking.showtime);

    const targetShowtimeId =
      dto.modificationType === 'seats'
        ? ticket.booking.showtimeId
        : this.requireShowtimeId(dto);

    const targetShowtime = await this.prisma.showtime.findUnique({
      where: { id: targetShowtimeId },
      select: {
        id: true,
        movieId: true,
        roomId: true,
        date: true,
        startTime: true,
      },
    });
    if (!targetShowtime) {
      throw new NotFoundException('Showtime not found');
    }
    // Same film only — cross-movie "modification" is a refund + new order.
    if (targetShowtime.movieId !== ticket.booking.showtime.movieId) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
        message: 'Can only move to a showtime of the same movie',
        status: HttpStatus.CONFLICT,
      });
    }
    if (targetShowtime.id === ticket.booking.showtimeId) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New showtime must be different from the current one',
        status: HttpStatus.BAD_REQUEST,
      });
    }
    this.requireMutationWindow(targetShowtime);

    // Resolve the final seat set.
    const sameRoom = targetShowtime.roomId === ticket.booking.showtime.roomId;
    let newSeatIds: string[];
    if (dto.modificationType === 'showtime' && sameRoom && !dto.newSeats) {
      // Same room, no new seats — carry over silently.
      newSeatIds = ticket.booking.seats.map((row) => row.seatId);
    } else {
      if (!dto.newSeats || dto.newSeats.seatIds.length === 0) {
        throw new AppException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: sameRoom
            ? 'newSeats.seatIds is required for a seat change'
            : 'Moving to a different room requires newSeats.seatIds',
          status: HttpStatus.BAD_REQUEST,
        });
      }
      newSeatIds = [...new Set(dto.newSeats.seatIds)];
    }

    // New seats must exist in the target room.
    const seats = await this.prisma.seat.findMany({
      where: { roomId: targetShowtime.roomId, id: { in: newSeatIds } },
      include: { seatType: true },
    });
    if (seats.length !== newSeatIds.length) {
      throw new NotFoundException(
        'Some seats do not belong to the target showtime room',
      );
    }

    // Already committed to someone else (not this booking) → fail fast.
    // The unique constraint remains the race arbiter (P2002 → 409 below).
    const blocking = await this.prisma.seatReservation.findMany({
      where: {
        showtimeId: targetShowtime.id,
        seatId: { in: newSeatIds },
        bookingId: { not: ticket.bookingId },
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

    const oldTotal = Number(ticket.booking.totalPrice);
    const newSeatTotal = seats.reduce(
      (sum, seat) => sum + Number(seat.seatType.basePrice),
      0,
    );
    // Snacks stay untouched — only the seat half is re-priced.
    const seatSnapshot = await this.seatSnapshotTotal(ticket.bookingId);
    const snacksTotal = oldTotal - seatSnapshot;
    const newTotal = newSeatTotal + Math.max(0, snacksTotal);
    const delta = newTotal - oldTotal;

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // 1. Move the reservations (unique constraint guards the race).
        await tx.seatReservation.deleteMany({
          where: { bookingId: ticket.bookingId },
        });
        await tx.seatReservation.createMany({
          data: newSeatIds.map((seatId) => ({
            showtimeId: targetShowtime.id,
            seatId,
            userId: ownerId,
            bookingId: ticket.bookingId,
          })),
        });

        // 2. Swap the seat snapshot + retarget the booking.
        await tx.bookingSeat.deleteMany({
          where: { bookingId: ticket.bookingId },
        });
        await tx.bookingSeat.createMany({
          data: seats.map((seat) => ({
            bookingId: ticket.bookingId,
            seatId: seat.id,
            price: Number(seat.seatType.basePrice),
          })),
        });
        await tx.booking.update({
          where: { id: ticket.bookingId },
          data: { showtimeId: targetShowtime.id, totalPrice: newTotal },
        });

        // 3. Settle the money delta (writes Payment rows directly — see the
        //    module note on why TicketsModule never imports PaymentsModule).
        let refundStatus: 'none' | 'pending' = 'none';
        if (delta > 0) {
          await this.chargeTopUp(tx, ticket.bookingId, delta);
        } else if (delta < 0) {
          await this.openRefund(tx, ticket.bookingId, -delta);
          refundStatus = 'pending';
        }
        return refundStatus;
      });

      return {
        ticketId,
        showtimeId: targetShowtime.id,
        seatIds: newSeatIds,
        oldTotal,
        newTotal,
        delta,
        refundStatus: result,
      };
    } catch (error) {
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

  private requireShowtimeId(dto: ModifyTicketDto): string {
    if (!dto.newShowtime?.showtimeId) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'newShowtime.showtimeId is required for a showtime change',
        status: HttpStatus.BAD_REQUEST,
      });
    }
    return dto.newShowtime.showtimeId;
  }

  private requireMutationWindow(showtime: { date: Date; startTime: Date }) {
    const cutoff =
      getShowtimeStart(showtime).getTime() - CANCELLATION_WINDOW_SECONDS * 1000;
    if (Date.now() >= cutoff) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
        message: 'Ticket can no longer be modified (inside 1 hour of showtime)',
        status: HttpStatus.CONFLICT,
      });
    }
  }

  /**
   * The seat half of the current total, re-read from the snapshot (not
   * re-priced — a later price change must not rewrite history mid-modify).
   * Snacks = total − seats; carried over untouched.
   */
  private async seatSnapshotTotal(bookingId: string): Promise<number> {
    const rows = await this.prisma.bookingSeat.findMany({
      where: { bookingId },
      select: { price: true },
    });
    return rows.reduce((sum, row) => sum + Number(row.price), 0);
  }

  /**
   * Extra charge for pricier seats. Charged to the original payment method —
   * the user confirmed the new total when submitting the modify, so in this
   * simulation the top-up lands as `success` immediately (same 50/50 gateway
   * honesty would need a real redirect flow, out of scope).
   */
  private async chargeTopUp(
    tx: Prisma.TransactionClient,
    bookingId: string,
    amount: number,
  ) {
    const original = await tx.payment.findFirst({
      where: { bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
      select: { method: true },
    });
    await tx.payment.create({
      data: {
        bookingId,
        method: original?.method ?? 'vnpay',
        amount,
        status: 'success',
        kind: 'modification_topup',
        transactionRef: this.generateTransactionRef(),
      },
    });
  }

  /** Cheaper seats — the difference comes back as a pending refund. */
  private async openRefund(
    tx: Prisma.TransactionClient,
    bookingId: string,
    amount: number,
  ) {
    const latest = await tx.payment.findFirst({
      where: { bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    // Invariant: a ticket exists only after a successful booking payment, so
    // a `kind = 'booking'` row always exists here. Guard anyway — a refund
    // row without a payment is a dangling fact.
    if (!latest) {
      throw new AppException({
        code: ERROR_CODES.REFUND_NOT_ALLOWED,
        message: 'No original payment to refund against',
        status: HttpStatus.CONFLICT,
      });
    }
    await tx.refund.create({
      data: {
        paymentId: latest.id,
        amount,
        status: 'pending',
        reason: 'modification_downgrade',
      },
    });
  }

  /** "PS-" + 8 base64url chars (payment.transaction_ref unique). */
  private generateTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
