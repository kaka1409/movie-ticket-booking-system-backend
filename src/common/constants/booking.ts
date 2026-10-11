/**
 * Booking flow constants — contract §3.5.
 * Shared by the seats module (map response) and the bookings module
 * (hold TTL, payment window, create validation).
 */
export const SEAT_HOLD_TTL_SECONDS = 600;
export const BOOKING_PAYMENT_WINDOW_SECONDS = 600;
export const MAX_SEATS_PER_BOOKING = 8;

/**
 * Flat fee kept when a paid ticket is cancelled (contract §5.5). The refund
 * never goes negative — a ticket cheaper than the fee refunds 0 and is still
 * cancellable.
 */
export const CANCELLATION_FEE = 20000;

/**
 * Last moment a ticket can still be cancelled or transferred: 1 hour before
 * the showtime starts. Past it the cinema is committed to the room.
 */
export const CANCELLATION_WINDOW_SECONDS = 3600;

/** Ticket statuses, mirroring the Prisma default documentation on `Ticket.status`. */
export const TICKET_STATUSES = [
  'active',
  'used',
  'cancelled',
  'refunded',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Transfer lifecycle — `pending` is the only state the UI acts on today. */
export const TRANSFER_STATUSES = [
  'pending',
  'accepted',
  'declined',
  'cancelled',
] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export const REFUND_STATUSES = [
  'pending',
  'processing',
  'succeeded',
  'failed',
] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const PAYMENT_FAIL_REASONS = [
  'payment_declined',
  'insufficient_funds',
  'network_error',
  'expired_card',
] as const;

export type PaymentFailReason = (typeof PAYMENT_FAIL_REASONS)[number];

export function randomPaymentFailReason(): PaymentFailReason {
  return PAYMENT_FAIL_REASONS[
    Math.floor(Math.random() * PAYMENT_FAIL_REASONS.length)
  ];
}
