/**
 * The `PaymentsRepository.getBookingEticketSource` row, flattened for the
 * payload builder: everything `toBookingETicketPayload` reads. `seatConfigs`
 * carries only the room's SweetBox segments (the §4.1 `I(1-2)` label rule).
 */
export interface BookingEticketSource {
  id: string;
  totalPrice: unknown;
  seats: {
    seat: { rowLabel: string; seatNumber: number };
  }[];
  showtime: {
    date: Date;
    startTime: Date;
    movie: { title: string };
    room: {
      name: string;
      nameVi: string | null;
      cinema: { name: string };
      seatConfigs: {
        rowLabel: string;
        segmentStart: number;
        segmentEnd: number;
      }[];
    };
  };
}
