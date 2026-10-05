/**
 * Booking flow constants — contract §3.5.
 * Shared by the seats module (map response) and the bookings module
 * (hold TTL, payment window, create validation).
 */
export const SEAT_HOLD_TTL_SECONDS = 360;
export const BOOKING_PAYMENT_WINDOW_SECONDS = 600;
export const MAX_SEATS_PER_BOOKING = 8;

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
