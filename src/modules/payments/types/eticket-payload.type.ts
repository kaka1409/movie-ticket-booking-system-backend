/**
 * Durable snapshot stored on `EmailMessage.payload` when a booking settles.
 * Everything the worker needs is captured inside the settle transaction —
 * it never re-queries business tables, so a later edit (movie title, room
 * config) cannot rewrite a ticket that was already promised.
 *
 * `showtimeDate`/`showtimeStart` stay in cinema wall clock (`date`/`time`
 * columns, `Asia/Ho_Chi_Minh`): they are display strings, not instants, so
 * the worker formats them verbatim.
 */
export type BookingETicketPayload = {
  movieTitle: string;
  cinemaName: string;
  roomName: string;
  /** One display label per booked seat, §4.1 parity (`A5`, `I(1-2)`). */
  seatLabels: string[];
  /** 'YYYY-MM-DD' — the showtime `date` column as a wall-clock key. */
  showtimeDate: string;
  /** 'HH:mm' cinema wall clock. */
  showtimeStart: string;
  /** Booking total in whole VND. */
  totalAmount: number;
  ticketId: string;
  bookingId: string;
  /** Human-facing order reference (the payment's `PS-…` transaction ref). */
  bookingReference: string;
};
