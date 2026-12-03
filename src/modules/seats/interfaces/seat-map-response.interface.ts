import type { SeatMapRow } from './seat-map-row.interface';

export interface SeatMapResponse {
  showtimeId: string;
  rows: SeatMapRow[];
  /**
   * Room grid width in seat columns (aisle gutter excluded); `null` marks a
   * legacy layout whose seat numbers were compacted — clients must keep the
   * old fold-by-count render path for it.
   */
  seatColumnCount: number | null;
  seatPrices: { standard: number; vip: number; sweetbox: number };
  maxSeatsPerBooking: number;
  holdTtlSeconds: number;
}
