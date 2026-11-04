/**
 * Display data a notice carries. It is resolved once at write time — movie
 * titles and user names are canonical in both locales — which keeps rendering a
 * pure lookup with no read-time queries.
 */
export interface NotificationParams {
  ticketId?: string;
  movieTitle?: string;
  /** Movie detail route the notice links to (`/movies/:slug`). */
  movieSlug?: string;
  personName?: string;
  /**
   * Showtime instant as an ISO string, not a `Date`: the params column is JSON,
   * and the text is formatted per locale at read time.
   */
  showtimeStartAt?: string;
}
