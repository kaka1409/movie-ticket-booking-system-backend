import type { SweetboxConfigRow } from '../interfaces/sweetbox-config-row.interface';
import type { SweetboxSeatRow } from '../interfaces/sweetbox-seat-row.interface';
import type { SweetboxSegment } from '../interfaces/sweetbox-segment.interface';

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
