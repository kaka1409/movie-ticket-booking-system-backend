/** Per-movie seat capacity vs paid bookings over a showtime-date window. */
export interface MovieOccupancyRow {
  movieId: string;
  totalSeats: number;
  bookedSeats: number;
}
