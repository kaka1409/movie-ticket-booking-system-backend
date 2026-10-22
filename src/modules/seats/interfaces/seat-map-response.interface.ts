import type { SeatMapRow } from './seat-map-row.interface';

export interface SeatMapResponse {
  showtimeId: string;
  rows: SeatMapRow[];
  seatPrices: { standard: number; vip: number; sweetbox: number };
  maxSeatsPerBooking: number;
  holdTtlSeconds: number;
}
