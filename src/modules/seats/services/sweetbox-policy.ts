import { HttpStatus, Injectable } from '@nestjs/common';
import { SeatsRepository } from '../seats.repository';
import { AppException } from '../../../common/response/error.response';
import { ERROR_CODES } from '../../../common/constants/error-codes';

/** Minimal config shape the rule needs (a room segment range). */
export interface SweetboxConfigRow {
  rowLabel: string;
  segmentStart: number;
  segmentEnd: number;
}

export interface SweetboxSeatRow {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatType: { name: string };
}

export interface SweetboxSegment {
  rowLabel: string;
  segmentStart: number;
  segmentEnd: number;
}

/**
 * Pure rule, mirroring the seat map's cell building: a segment is a SweetBox
 * cell when any seat in its numeric range has the `SweetBox` type; selecting
 * part of that cell (but not all of it) is incomplete. Returns the offending
 * segments so callers can report them.
 */
export function findIncompleteSweetboxSegments(
  configs: SweetboxConfigRow[],
  seats: SweetboxSeatRow[],
  selectedSeatIds: ReadonlySet<string>,
): SweetboxSegment[] {
  const incomplete: SweetboxSegment[] = [];

  for (const config of configs) {
    const segmentSeats = seats.filter(
      (seat) =>
        seat.rowLabel === config.rowLabel &&
        seat.seatNumber >= config.segmentStart &&
        seat.seatNumber <= config.segmentEnd,
    );
    if (segmentSeats.length < 2) continue;
    if (!segmentSeats.some((seat) => seat.seatType.name === 'SweetBox')) {
      continue;
    }

    const chosen = segmentSeats.filter((seat) => selectedSeatIds.has(seat.id));
    if (chosen.length > 0 && chosen.length < segmentSeats.length) {
      incomplete.push({
        rowLabel: config.rowLabel,
        segmentStart: config.segmentStart,
        segmentEnd: config.segmentEnd,
      });
    }
  }

  return incomplete;
}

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
