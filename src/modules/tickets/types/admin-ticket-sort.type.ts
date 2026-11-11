/**
 * Whitelist for `GET /admin/tickets?sort=`. `showtimeDate` orders two to-one
 * relations deep (`booking.showtime.date`, then `startTime`).
 */
export const ADMIN_TICKET_SORT_FIELDS = [
  'issuedAt',
  'status',
  'showtimeDate',
] as const;

export type AdminTicketSortField = (typeof ADMIN_TICKET_SORT_FIELDS)[number];
