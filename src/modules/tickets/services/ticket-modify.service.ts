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
import { requireModificationWindow } from '../ticket-mutation-window';
import { EligibleShowtimeResponseSchema } from '../dto/eligible-showtime.response.schema';

export interface ModifyResult {
  ticketId: string;
  showtimeId: string;
  seatIds: string[];
  oldTotal: number;
  newTotal: number;
  delta: number;
  refundStatus: 'none' | 'pending';
}

/** Modify showtime/seats post-purchase. Seats room-scoped (cross-room needs newSeats; same-room carries over). One tx: reservation swap (@@unique arbiter, P2002→409) → booking rows → money delta. */
@Injectable()
export class TicketModifyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ticketsService: TicketsService,
  ) {}

  async getEligibleShowtimes(ticketId: string, ownerId: string) {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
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

    return EligibleShowtimeResponseSchema.array().parse(
      rows.filter(
        (row) => getShowtimeStart(row).getTime() > earliest.getTime(),
      ),
    );
  }

  async modifyTicketShowtimeAndSeats(
    ticketId: string,
    ownerId: string,
    dto: ModifyTicketDto,
  ): Promise<ModifyResult> {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
      ticketId,
      ownerId,
    );
    requireModificationWindow(ticket.booking.showtime, 'modify');

    const targetShowtimeId =
      dto.modificationType === 'seats'
        ? ticket.booking.showtimeId
        : this.requireTargetShowtimeId(dto);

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
    requireModificationWindow(targetShowtime, 'modify');

    const sameRoom = targetShowtime.roomId === ticket.booking.showtime.roomId;
    let newSeatIds: string[];
    if (dto.modificationType === 'showtime' && sameRoom && !dto.newSeats) {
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

    const seats = await this.prisma.seat.findMany({
      where: { roomId: targetShowtime.roomId, id: { in: newSeatIds } },
      include: { seatType: true },
    });
    if (seats.length !== newSeatIds.length) {
      throw new NotFoundException(
        'Some seats do not belong to the target showtime room',
      );
    }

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
    const seatSnapshot = await this.getBookedSeatSnapshotTotal(
      ticket.bookingId,
    );
    const snacksTotal = oldTotal - seatSnapshot;
    const newTotal = newSeatTotal + Math.max(0, snacksTotal);
    const delta = newTotal - oldTotal;

    try {
      const result = await this.prisma.$transaction(async (tx) => {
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

        let refundStatus: 'none' | 'pending' = 'none';
        if (delta > 0) {
          await this.chargeSeatUpgradeTopUp(tx, ticket.bookingId, delta);
        } else if (delta < 0) {
          await this.openDowngradeRefund(tx, ticket.bookingId, -delta);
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

  private requireTargetShowtimeId(dto: ModifyTicketDto): string {
    if (!dto.newShowtime?.showtimeId) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'newShowtime.showtimeId is required for a showtime change',
        status: HttpStatus.BAD_REQUEST,
      });
    }
    return dto.newShowtime.showtimeId;
  }

  /** Seat-half total re-read from snapshot (not re-priced — later price changes don't rewrite history); snacks = total−seats untouched. */
  private async getBookedSeatSnapshotTotal(bookingId: string): Promise<number> {
    const rows = await this.prisma.bookingSeat.findMany({
      where: { bookingId },
      select: { price: true },
    });
    return rows.reduce((sum, row) => sum + Number(row.price), 0);
  }

  /** Top-up charged to original method; simulated as immediate success (real redirect flow out of scope). */
  private async chargeSeatUpgradeTopUp(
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
        transactionRef: this.generatePaymentTransactionRef(),
      },
    });
  }

  private async openDowngradeRefund(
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

  private generatePaymentTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
