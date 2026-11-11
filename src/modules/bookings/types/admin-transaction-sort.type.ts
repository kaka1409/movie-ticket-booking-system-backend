/**
 * Whitelist for `GET /admin/transactions?sort=`. `showtimeDate` orders through
 * the booking's to-one `showtime` relation (date, then startTime).
 */
export const ADMIN_TRANSACTION_SORT_FIELDS = [
  'createdAt',
  'totalPrice',
  'status',
  'showtimeDate',
] as const;

export type AdminTransactionSortField =
  (typeof ADMIN_TRANSACTION_SORT_FIELDS)[number];
