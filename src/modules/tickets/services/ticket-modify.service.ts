import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { MUTATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import type { SupportedLocale } from 'src/common/utils/locale';
import { ModifyTicketDto } from '../dto/modify-ticket.dto';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { TicketQrService } from './ticket-qr.service';
import { SweetboxPolicy } from 'src/modules/seats/services/sweetbox-policy';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import { getSeatSwapPrices } from '../utils/seat-type-mix.util';
import { hasSameSeats } from '../utils/seat-set.util';
import type { ModifyResult } from '../interfaces/modify-result.interface';
import { buildEligibleShowtimeResponseSchema } from '../schemas/eligible-showtime.response.schema';

type MutableTicket = Awaited<
  ReturnType<TicketsService['requireModifiableTicket']>
>;

/**
 * Post-purchase change with **no money movement**: move to another showtime of
 * the same movie inside the same cinema, and/or swap seats with the same seat
 * type mix. Anything that would change the amount paid answers 409 and points
 * at cancel + rebook — top-up and refund rails do not exist yet, and a fake
 * payment row is worse than a refusal.
 */
@Injectable()
export class TicketModifyService {
  private readonly logger = new Logger(TicketModifyService.name);

  constructor(
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
    private readonly sweetboxPolicy: SweetboxPolicy,
    private readonly qrService: TicketQrService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** Showtimes the ticket could move to: same movie + cinema, still outside the mutation cutoff. */
  async getEligibleShowtimes(
    ticketId: string,
    ownerId: string,
    lang: SupportedLocale,
  ) {
    const ticket = await this.ticketsService.requireModifiableTicket(
      ticketId,
      ownerId,
    );
    const currentShowtime = ticket.booking.showtime;

    const earliest = new Date(Date.now() + MUTATION_WINDOW_SECONDS * 1000);
    const rows = await this.ticketsRepository.getEligibleShowtimes(
      currentShowtime.movieId,
      ticket.booking.showtimeId,
      currentShowtime.room.cinemaId,
    );

    return buildEligibleShowtimeResponseSchema(currentShowtime.roomId, lang)
      .array()
      .parse(
        rows.filter(
          (row) => getShowtimeStart(row).getTime() > earliest.getTime(),
        ),
      );
  }

  /**
   * Apply the one allowed post-purchase change (new showtime and/or same-price
   * seat swap) in a single transaction: claim the modification slot, move the
   * seat reservations, rewrite the booking snapshot when the room changed, and
   * rotate the QR token so a screenshot of the old ticket stops working.
   */
  async modifyTicket(
    ticketId: string,
    ownerId: string,
    dto: ModifyTicketDto,
  ): Promise<ModifyResult> {
    const ticket = await this.ticketsService.requireModifiableTicket(
      ticketId,
      ownerId,
    );
    const currentShowtime = ticket.booking.showtime;
    requireModificationWindow(currentShowtime, 'modify');

    const existing =
      await this.ticketsRepository.getTicketModificationByTicketId(ticketId);
    if (existing) {
      throw this.limitReachedError();
    }

    const requestedSeatIds = dto.newSeatIds ?? [];
    const isSeatChange = requestedSeatIds.length > 0;
    if (!dto.newShowtimeId && !isSeatChange) {
      throw this.validationError(
        'Send newShowtimeId, newSeatIds, or both — nothing to change',
      );
    }

    const targetShowtime = dto.newShowtimeId
      ? await this.getTargetShowtime(dto.newShowtimeId, ticket)
      : currentShowtime;

    const currentSeatIds = ticket.booking.seats.map((row) => row.seatId);
    const newSeatIds = isSeatChange
      ? [...new Set(requestedSeatIds)]
      : currentSeatIds;

    // The seat map marks a ticket's own seats as occupied, so only a direct API
    // call reaches this: it would burn the one-change slot and rotate the QR
    // without moving anything.
    if (
      targetShowtime.id === currentShowtime.id &&
      hasSameSeats(newSeatIds, currentSeatIds)
    ) {
      throw this.validationError(
        'Selected seats are unchanged — nothing to change',
      );
    }

    const isRoomChange = targetShowtime.roomId !== currentShowtime.roomId;
    if (isRoomChange && !isSeatChange) {
      throw this.validationError(
        'Moving to a different room requires newSeatIds',
      );
    }

    const bookingSeats = isSeatChange
      ? await this.resolveSeatSwap(ticket, targetShowtime.roomId, newSeatIds)
      : null;

    const blocking = await this.ticketsRepository.getBlockingReservations(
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

    const qrToken = this.qrService.mintQrToken();
    try {
      await this.ticketsRepository.withTransaction(async (client) => {
        // Claim the one-change slot first: a second change loses the unique
        // `ticket_id` insert and rolls the whole transaction back.
        await this.ticketsRepository.createTicketModification(
          {
            ticketId,
            actorId: ownerId,
            fromShowtimeId: currentShowtime.id,
            toShowtimeId: targetShowtime.id,
            fromSeatIds: currentSeatIds,
            toSeatIds: newSeatIds,
          },
          client,
        );

        await this.ticketsRepository.deleteSeatReservations(
          ticket.bookingId,
          client,
        );
        await this.ticketsRepository.createSeatReservations(
          newSeatIds.map((seatId) => ({
            showtimeId: targetShowtime.id,
            seatId,
            userId: ownerId,
            bookingId: ticket.bookingId,
          })),
          client,
        );

        // Same room keeps both `BookingSeat` rows and `Booking.totalPrice`
        // untouched; only a room change rewrites the seat snapshot.
        if (bookingSeats) {
          await this.ticketsRepository.deleteBookingSeats(
            ticket.bookingId,
            client,
          );
          await this.ticketsRepository.createBookingSeats(
            bookingSeats.map((seat) => ({
              bookingId: ticket.bookingId,
              seatId: seat.seatId,
              price: seat.price,
            })),
            client,
          );
        }
        if (targetShowtime.id !== currentShowtime.id) {
          await this.ticketsRepository.updateBooking(
            ticket.bookingId,
            { showtimeId: targetShowtime.id },
            client,
          );
        }

        // A screenshot of the old ticket must stop working after a change.
        await this.ticketsRepository.updateTicket(
          ticketId,
          { qrToken },
          client,
        );
      });
    } catch (error) {
      throw this.toModifyError(error);
    }

    const total = Number(ticket.booking.totalPrice);
    this.logger.log(
      `ticket modified: ticket=${ticketId} user=${ownerId} showtime ${currentShowtime.id} -> ${targetShowtime.id} seats=${newSeatIds.length} delta=0`,
    );
    // The QR was rotated: the screenshot the user holds is dead, and the notice
    // is what tells them the new time — a seat-only swap has no time to state.
    void this.notificationsService.notifyTicketModified({
      userId: ownerId,
      ticketId,
      showtimeStartAt:
        targetShowtime.id === currentShowtime.id
          ? undefined
          : getShowtimeStart(targetShowtime).toISOString(),
    });
    return {
      ticketId,
      showtimeId: targetShowtime.id,
      seatIds: newSeatIds,
      oldTotal: total,
      newTotal: total,
      delta: 0,
    };
  }

  /** Same movie, same cinema, a different showtime that is still outside the cutoff. */
  private async getTargetShowtime(showtimeId: string, ticket: MutableTicket) {
    const target =
      await this.ticketsRepository.getShowtimeForModify(showtimeId);
    if (!target) {
      throw new NotFoundException('Showtime not found');
    }
    if (target.id === ticket.booking.showtimeId) {
      throw this.validationError(
        'New showtime must be different from the current one',
      );
    }
    if (target.movieId !== ticket.booking.showtime.movieId) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
        message: 'Can only move to a showtime of the same movie',
        status: HttpStatus.CONFLICT,
      });
    }
    if (target.room.cinemaId !== ticket.booking.showtime.room.cinemaId) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
        message: 'Can only move to a showtime at the same cinema',
        status: HttpStatus.CONFLICT,
      });
    }
    requireModificationWindow(target, 'modify');
    return target;
  }

  /**
   * Validates the seat side and returns the rows to write, priced from the
   * booking's own snapshot (never today's `basePrice`) so the total is byte
   * for byte the amount already paid.
   */
  private async resolveSeatSwap(
    ticket: MutableTicket,
    roomId: string,
    newSeatIds: string[],
  ): Promise<{ seatId: string; price: number }[]> {
    const currentSeats = ticket.booking.seats;
    if (newSeatIds.length !== currentSeats.length) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_SEAT_COUNT_MISMATCH,
        message: `A ticket covers ${currentSeats.length} seat(s); pick the same number`,
        status: HttpStatus.CONFLICT,
      });
    }

    const seats = await this.ticketsRepository.getSeatsInRoom(
      roomId,
      newSeatIds,
    );
    if (seats.length !== newSeatIds.length) {
      throw new NotFoundException(
        'Some seats do not belong to the target showtime room',
      );
    }

    const prices = getSeatSwapPrices(
      currentSeats.map((row) => ({
        seatTypeId: row.seat.seatTypeId,
        price: Number(row.price),
      })),
      seats.map((seat) => seat.seatTypeId),
    );
    if (!prices) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_REQUIRES_PAYMENT,
        message:
          'Seats of another type change the price — cancel and rebook instead',
        status: HttpStatus.CONFLICT,
      });
    }

    // Moving into a SweetBox cell must still take the whole pair.
    await this.sweetboxPolicy.assertComplete(roomId, newSeatIds);

    return newSeatIds.map((seatId, index) => ({
      seatId,
      price: prices[index],
    }));
  }

  /**
   * Two unique indexes are expected here: the one-change-per-ticket insert and
   * the seat-reservation (`showtime_id, seat_id`) race. The generated client is
   * ESM-only and cannot load under Jest, so the error is read structurally.
   */
  private toModifyError(error: unknown) {
    const { code, meta } = error as {
      code?: string;
      meta?: { target?: unknown; modelName?: string };
    };
    if (code !== 'P2002') return error;

    const target = meta?.target;
    const columns = Array.isArray(target)
      ? target.join(',')
      : typeof target === 'string'
        ? target
        : '';
    if (
      meta?.modelName === 'TicketModification' ||
      columns.includes('ticket_modification') ||
      columns.includes('ticket_id')
    ) {
      return this.limitReachedError();
    }
    return new AppException({
      code: ERROR_CODES.SEAT_TAKEN,
      message: 'Some selected seats are no longer available',
      status: HttpStatus.CONFLICT,
    });
  }

  private limitReachedError() {
    return new AppException({
      code: ERROR_CODES.MODIFICATION_LIMIT_REACHED,
      message: 'A ticket can be changed only once',
      status: HttpStatus.CONFLICT,
    });
  }

  private validationError(message: string) {
    return new AppException({
      code: ERROR_CODES.VALIDATION_ERROR,
      message,
      status: HttpStatus.BAD_REQUEST,
    });
  }
}
