/** Per-movie box office row over a showtime-date window. */
export interface MovieRevenueRow {
  movieId: string;
  title: string;
  slug: string;
  posterUrl: string | null;
  revenue: number;
  ticketsSold: number;
}
