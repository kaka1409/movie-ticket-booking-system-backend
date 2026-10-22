/**
 * Display data a notice carries. It is resolved once at write time — movie
 * titles and user names are canonical in both locales — which keeps rendering a
 * pure lookup with no read-time queries.
 */
export interface NotificationParams {
  ticketId?: string;
  movieTitle?: string;
  personName?: string;
}
