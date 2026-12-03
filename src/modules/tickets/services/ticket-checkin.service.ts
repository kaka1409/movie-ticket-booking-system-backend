import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import {
  getShowtimeEnd,
  getShowtimeStart,
} from 'src/common/utils/showtime-time';
import { SeatsService } from '../../seats/services/seats.service';
import { TicketsRepository } from '../tickets.repository';
import { TicketQrService } from './ticket-qr.service';
import { TicketWithCheckin, toCheckinResult } from '../mappers/checkin.mapper';
import {
  CheckinResponse,
  CheckinResponseSchema,
} from '../schemas/checkin.response.schema';

/** Showtime window shape the gate needs (avoids leaking the full Prisma row into helpers). */
type CheckinShowtime = {
  date: Date;
  startTime: Date;
  endTime: Date;
};

/**
 * Gate check-in: authenticate the QR signature, enforce the showtime window,
 * and flip `active → used` in one conditional UPDATE (the DB wins the race, so
 * two scanners cannot both report success).
 */
@Injectable()
export class TicketCheckinService {
  private readonly logger = new Logger(TicketCheckinService.name);

  constructor(
    private readonly repository: TicketsRepository,
    private readonly qrService: TicketQrService,
    private readonly seatsService: SeatsService,
    private readonly config: ConfigService,
  ) {}

  /**
   * QR scan path: verify the signed payload, then bind it to the stored row
   * before the shared check-in tail runs. A forged or rotated token answers
   * `INVALID_QR` rather than touching ticket state.
   */
  async checkIn(payload: string, staffId: string): Promise<CheckinResponse> {
    const decoded = this.qrService.verifyQrScanPayload(payload);
    if (!decoded) {
      throw this.invalidQr();
    }

    const ticket = await this.repository.getTicketForCheckin(decoded.ticketId);
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    // The signature already binds id↔token; comparing the stored token catches
    // a rotated row (future payload format changes) without trusting the HMAC alone.
    if (!this.tokensMatch(decoded.qrToken, ticket.qrToken)) {
      throw this.invalidQr();
    }

    return this.performCheckin(ticket, staffId);
  }

  /**
   * Manual gate path — same gates as the QR scan, minus signature verification.
   * Used when a ticket's QR will not read but staff can still identify it.
   */
  async checkInById(
    ticketId: string,
    staffId: string,
  ): Promise<CheckinResponse> {
    const ticket = await this.repository.getTicketForCheckin(ticketId);
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    return this.performCheckin(ticket, staffId);
  }

  /** Shared tail: paid gate → status/window gates → conditional flip → result. */
  private async performCheckin(
    ticket: TicketWithCheckin,
    staffId: string,
  ): Promise<CheckinResponse> {
    if (ticket.booking.status !== 'paid') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Booking is not paid',
        status: HttpStatus.CONFLICT,
      });
    }

    this.assertCheckinable(ticket);
    this.assertWithinShowtime(ticket.booking.showtime);

    const usedAt = new Date();
    const { count } = await this.repository.markTicketUsed(ticket.id, usedAt);
    if (count === 0) {
      // Lost the race to another scanner (or to the expiry sweep).
      const current = await this.repository.getTicketForCheckin(ticket.id);
      throw this.notCheckinable(current?.status, current?.usedAt ?? null);
    }

    const segments = await this.seatsService.loadSweetboxSegments(
      ticket.booking.showtime.roomId,
      ticket.booking.seats.map((row) => row.seat.rowLabel),
    );

    this.logger.log(
      `checkin ticket=${ticket.id} booking=${ticket.bookingId} staff=${staffId}`,
    );

    return CheckinResponseSchema.parse(
      toCheckinResult(ticket, segments, usedAt),
    );
  }

  /** Status gate — a used/expired/revoked entitlement never reaches the window check. */
  private assertCheckinable(ticket: TicketWithCheckin): void {
    if (ticket.status === 'active' && !ticket.revokedAt) {
      return;
    }
    throw this.notCheckinable(ticket.status, ticket.usedAt);
  }

  private assertWithinShowtime(showtime: CheckinShowtime): void {
    // Demo escape hatch (CHECKIN_WINDOW_BYPASS): rehearsing the gate outside
    // showtime hours skips both the opens-at-start and ended bounds.
    if (this.config.get('CHECKIN_WINDOW_BYPASS') === 'true') return;
    const now = Date.now();
    if (now < getShowtimeStart(showtime).getTime()) {
      // The sweep runs every minute, so a scan can land in the gap between the
      // showtime end and the row flipping to `expired`.
      throw new AppException({
        code: ERROR_CODES.CHECKIN_NOT_OPEN,
        message: 'Check-in opens when the showtime starts',
        status: HttpStatus.CONFLICT,
      });
    }
    if (now > getShowtimeEnd(showtime).getTime()) {
      throw this.expired();
    }
  }

  private notCheckinable(
    status: TicketWithCheckin['status'] | undefined,
    usedAt: Date | null,
  ): AppException {
    if (status === 'used') {
      return new AppException({
        code: ERROR_CODES.TICKET_ALREADY_USED,
        message: usedAt
          ? `Ticket was already used at ${usedAt.toISOString()}`
          : 'Ticket was already used',
        status: HttpStatus.CONFLICT,
      });
    }
    if (status === 'expired') {
      return this.expired();
    }
    return new AppException({
      code: ERROR_CODES.TICKET_NOT_ACTIVE,
      message: 'Ticket is no longer valid',
      status: HttpStatus.CONFLICT,
    });
  }

  private expired(): AppException {
    return new AppException({
      code: ERROR_CODES.TICKET_EXPIRED,
      message: 'Ticket expired — the showtime has ended',
      status: HttpStatus.CONFLICT,
    });
  }

  private invalidQr(): AppException {
    return new AppException({
      code: ERROR_CODES.INVALID_QR,
      message: 'Invalid QR code',
      status: HttpStatus.BAD_REQUEST,
    });
  }

  private tokensMatch(expected: string, actual: string): boolean {
    const expectedBuffer = Buffer.from(expected);
    const actualBuffer = Buffer.from(actual);
    return (
      expectedBuffer.length === actualBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, actualBuffer)
    );
  }
}
