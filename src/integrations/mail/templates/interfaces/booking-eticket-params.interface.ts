/**
 * Inputs for the booking-eticket template. Everything is already display-ready:
 * `showtimeDate`/`totalAmount` arrive preformatted by the caller (the worker
 * owns locale-aware date/money formatting), `seatLabels` is one label per seat
 * (e.g. `["A5", "A6"]`).
 */
export interface BookingETicketParams {
  movieTitle: string;
  cinemaName: string;
  roomName: string;
  seatLabels: string[];
  showtimeDate: string;
  showtimeStart: string;
  totalAmount: string;
  ticketUrl: string;
  bookingReference: string;
}
