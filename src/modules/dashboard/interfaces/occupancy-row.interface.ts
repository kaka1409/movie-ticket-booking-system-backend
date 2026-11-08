/** Per-showtime capacity vs paid bookings for one cinema date (`YYYY-MM-DD`). */
export interface OccupancyRow {
  day: string;
  totalSeats: number;
  bookedSeats: number;
}
