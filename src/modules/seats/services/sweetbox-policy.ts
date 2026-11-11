import { HttpStatus, Injectable } from '@nestjs/common';
import { SeatsRepository } from '../seats.repository';
import { AppException } from '../../../common/response/error.response';
import { ERROR_CODES } from '../../../common/constants/error-codes';
import { getIncompleteSweetboxSegments } from '../utils/sweetbox-policy.util';

/**
 * Server-side half of the SweetBox pair rule (the seat map only draws the
 * cell; the API must reject a partial selection). Holds, booking and
 * seat-modification all go through here so the rule has one home.
 */
@Injectable()
export class SweetboxPolicy {
  constructor(private readonly seatsRepository: SeatsRepository) {}

  /**
   * Throws `VALIDATION_ERROR` when the selection splits a SweetBox pair.
   * Only the rows the selected ids actually touch are inspected; ids that
   * belong to no room seat are ignored here — the caller's own validation
   * reports those as 404/400.
   */
  async assertComplete(roomId: string, seatIds: string[]): Promise<void> {
    const seats = await this.seatsRepository.getRoomSeatsWithType(roomId);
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

    const configs = await this.seatsRepository.getRoomSeatConfigsByRows(
      roomId,
      rows,
    );
    const incomplete = getIncompleteSweetboxSegments(configs, seats, selected);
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
