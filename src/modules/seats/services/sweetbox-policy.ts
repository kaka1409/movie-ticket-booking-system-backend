import { HttpStatus, Injectable } from '@nestjs/common';
import { SeatsRepository } from '../seats.repository';
import { AppException } from '../../../common/response/error.response';
import { ERROR_CODES } from '../../../common/constants/error-codes';
import { findIncompleteSweetboxSegments } from '../utils/sweetbox-policy.util';

/**
 * Server-side half of the SweetBox pair rule (the seat map only draws the
 * cell; the API must reject a partial selection). Holds, booking and
 * seat-modification all go through here so the rule has one home.
 */
@Injectable()
export class SweetboxPolicy {
  constructor(private readonly seatsRepository: SeatsRepository) {}

  async assertComplete(roomId: string, seatIds: string[]): Promise<void> {
    const seats = await this.seatsRepository.findRoomSeatsWithType(roomId);
    const selected = new Set(seatIds);
    const rows = [
      ...new Set(
        seats
          .filter((seat) => selected.has(seat.id))
          .map((seat) => seat.rowLabel),
      ),
    ];
    // Unknown/foreign ids are the caller's 404 to report, not this rule's.
    if (rows.length === 0) return;

    const configs = await this.seatsRepository.findRoomSeatConfigsByRows(
      roomId,
      rows,
    );
    const incomplete = findIncompleteSweetboxSegments(configs, seats, selected);
    if (incomplete.length === 0) return;

    const cells = incomplete
      .map(
        (seg) => `${seg.rowLabel} seats ${seg.segmentStart}-${seg.segmentEnd}`,
      )
      .join(', ');

    throw new AppException({
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `A SweetBox pair must be booked together (${cells})`,
      status: HttpStatus.BAD_REQUEST,
    });
  }
}
