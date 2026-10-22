import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { Prisma } from 'src/generated/prisma/client';
import { ModifyTicketDto } from '../dto/modify-ticket.dto';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { SweetboxPolicy } from 'src/modules/seats/services/sweetbox-policy';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import type { ModifyResult } from '../interfaces/modify-result.interface';
import { EligibleShowtimeResponseSchema } from '../schemas/eligible-showtime.response.schema';

/** Modify showtime/seats post-purchase. Seats room-scoped (cross-room needs newSeats; same-room carries over). One tx: reservation swap (@@unique arbiter, P2002→409) → booking rows → money delta. */
@Injectable()
export class TicketModifyService {
  constructor(
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
    private readonly sweetboxPolicy: SweetboxPolicy,
  ) {}

  async getEligibleShowtimes(ticketId: string, ownerId: string) {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
      ticketId,
      ownerId,
    );

    const earliest = new Date(Date.now() + CANCELLATION_WINDOW_SECONDS * 1000);
    const rows = await this.ticketsRepository.findEligibleShowtimes(
      ticket.booking.showtime.movieId,
      ticket.booking.showtimeId,
    );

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

    const targetShowtime =
      await this.ticketsRepository.findShowtimeForModify(targetShowtimeId);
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

    const seats = await this.ticketsRepository.findSeatsInRoom(
      targetShowtime.roomId,
      newSeatIds,
    );
    if (seats.length !== newSeatIds.length) {
      throw new NotFoundException(
        'Some seats do not belong to the target showtime room',
      );
    }

    // Moving into a SweetBox cell must still take the whole pair.
    await this.sweetboxPolicy.assertComplete(targetShowtime.roomId, newSeatIds);

    const blocking = await this.ticketsRepository.findBlockingReservations(
      targetShowtime.id,
      newSeatIds,
      ticket.bookingId,
    );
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
      const result = await this.ticketsRepository.withTransaction(
        async (tx) => {
          await this.ticketsRepository.deleteSeatReservations(
            ticket.bookingId,
            tx,
          );
          await this.ticketsRepository.createSeatReservations(
            newSeatIds.map((seatId) => ({
              showtimeId: targetShowtime.id,
              seatId,
              userId: ownerId,
              bookingId: ticket.bookingId,
            })),
            tx,
          );

          await this.ticketsRepository.deleteBookingSeats(ticket.bookingId, tx);
          await this.ticketsRepository.createBookingSeats(
            seats.map((seat) => ({
              bookingId: ticket.bookingId,
              seatId: seat.id,
              price: Number(seat.seatType.basePrice),
            })),
            tx,
          );
          await this.ticketsRepository.updateBooking(
            ticket.bookingId,
            { showtimeId: targetShowtime.id, totalPrice: newTotal },
            tx,
          );

          let refundStatus: 'none' | 'pending' = 'none';
          if (delta > 0) {
            await this.chargeSeatUpgradeTopUp(tx, ticket.bookingId, delta);
          } else if (delta < 0) {
            await this.openDowngradeRefund(tx, ticket.bookingId, -delta);
            refundStatus = 'pending';
          }
          return refundStatus;
        },
      );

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
    const rows =
      await this.ticketsRepository.getBookingSeatSnapshotTotal(bookingId);
    return rows.reduce((sum, row) => sum + Number(row.price), 0);
  }

  /** Top-up charged to original method; simulated as immediate success (real redirect flow out of scope). */
  private async chargeSeatUpgradeTopUp(
    tx: Prisma.TransactionClient,
    bookingId: string,
    amount: number,
  ) {
    const original = await this.ticketsRepository.findLatestBookingPayment(
      bookingId,
      tx,
    );
    await this.ticketsRepository.createPayment(
      {
        bookingId,
        method: original?.method ?? 'vnpay',
        amount,
        status: 'success',
        kind: 'modification_topup',
        transactionRef: this.generatePaymentTransactionRef(),
      },
      tx,
    );
  }

  private async openDowngradeRefund(
    tx: Prisma.TransactionClient,
    bookingId: string,
    amount: number,
  ) {
    const latest = await this.ticketsRepository.findLatestBookingPayment(
      bookingId,
      tx,
    );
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
    await this.ticketsRepository.createRefund(
      {
        paymentId: latest.id,
        amount,
        status: 'pending',
        reason: 'modification_downgrade',
      },
      tx,
    );
  }

  private generatePaymentTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
