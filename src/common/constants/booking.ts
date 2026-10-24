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
 * Last moment a ticket can still be cancelled, modified or transferred:
 * 2 hours before the showtime starts. Past it the cinema is committed to the
 * room and the seat can no longer be resold.
 */
export const MUTATION_WINDOW_SECONDS = 7200;

/** Failure reasons are the canonical `PaymentFailReason` enum values. */
const PAYMENT_FAIL_REASONS = Object.values(PaymentFailReason);

export function randomPaymentFailReason(): PaymentFailReason {
  return PAYMENT_FAIL_REASONS[
    Math.floor(Math.random() * PAYMENT_FAIL_REASONS.length)
  ];
}
