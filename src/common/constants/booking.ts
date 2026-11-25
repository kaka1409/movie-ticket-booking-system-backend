/**
 * Booking flow constants — contract §3.5.
 */
export const SEAT_HOLD_TTL_SECONDS = 600;
export const BOOKING_PAYMENT_WINDOW_SECONDS = 600;
export const MAX_SEATS_PER_BOOKING = 8;
export const MAX_COMBOS_PER_BOOKING = 15;
export const MAX_FOODS_PER_BOOKING = 15;

/**
 * How long the recipient has to pay after accepting a ticket transfer
 * (contract §7.4). Short on purpose: accepting keeps the QR revoked and the
 * ticket blocked for both sides, so an unpaid acceptance must not hold it for
 * long. When it lapses the transfer is terminal and the sender has to send
 * the ticket again.
 */
export const TRANSFER_PAYMENT_WINDOW_SECONDS = 900;

/**
 * Last moment a ticket can still be cancelled, modified or transferred:
 * 2 hours before the showtime starts. Past it the cinema is committed to the
 * room and the seat can no longer be resold.
 */
export const MUTATION_WINDOW_SECONDS = 7200;

/**
 * How long before the showtime the "don't forget" notice goes out. A ticket
 * sold inside this window gets no reminder — the buyer cannot have forgotten.
 */
export const SHOWTIME_REMINDER_LEAD_HOURS = 12;
