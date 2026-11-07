/**
 * Stable notice codes. A row stores the code plus its params, and the wire text
 * is rendered from them at read time (`?lang=`), so one inbox can be read in
 * either language without the rows being rewritten.
 */
export const NOTIFICATION_CODES = [
  'payment_success',
  'payment_failed',
  'transfer_received',
  'transfer_awaiting_payment',
  'transfer_accepted',
  'transfer_payment_success',
  'transfer_declined',
  'transfer_cancelled',
  'transfer_expired',
  'transfer_offer_expired',
  'ticket_cancelled',
  'booking_expired',
  'booking_cancelled',
  'ticket_modified',
  'showtime_reminder',
  'review_removed',
  'review_restored',
] as const;

export type NotificationCode = (typeof NOTIFICATION_CODES)[number];
