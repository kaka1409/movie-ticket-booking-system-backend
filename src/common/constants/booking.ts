import { PaymentFailReason } from 'src/generated/prisma/client';

/**
 * Booking flow constants — contract §3.5.
 */
export const SEAT_HOLD_TTL_SECONDS = 600;
export const BOOKING_PAYMENT_WINDOW_SECONDS = 600;
export const MAX_SEATS_PER_BOOKING = 8;
export const MAX_COMBOS_PER_BOOKING = 15;
export const MAX_FOODS_PER_BOOKING = 15;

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

/** Failure reasons are the canonical `PaymentFailReason` enum values. */
const PAYMENT_FAIL_REASONS = Object.values(PaymentFailReason);

export function randomPaymentFailReason(): PaymentFailReason {
  return PAYMENT_FAIL_REASONS[
    Math.floor(Math.random() * PAYMENT_FAIL_REASONS.length)
  ];
}
