/** Paid-seat / checked-in seat counts for one showtime (`$queryRaw` rows). */
export interface ShowtimeSeatCountRow {
  showtimeId: string;
  seats: number;
}
