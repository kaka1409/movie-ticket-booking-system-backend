/**
 * Seat label formatting — MUST stay in parity with the frontend
 * `features/booking/utils.ts::getSeatLabel` (contract §4.1):
 * - sweetbox seat inside a config segment → `${rowLabel}(${segmentStart}-${segmentEnd})` e.g. "I(1-2)"
 * - otherwise → `${rowLabel}${seatNumber}` e.g. "A1", "G10"
 */
export interface SeatSegmentRange {
  segmentStart: number;
  segmentEnd: number;
}

export function buildSeatLabel(
  rowLabel: string,
  seatNumber: number,
  segment?: SeatSegmentRange,
): string {
  if (
    segment &&
    seatNumber >= segment.segmentStart &&
    seatNumber <= segment.segmentEnd
  ) {
    return `${rowLabel}(${segment.segmentStart}-${segment.segmentEnd})`;
  }
  return `${rowLabel}${seatNumber}`;
}
