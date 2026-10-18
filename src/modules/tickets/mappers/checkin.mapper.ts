import type { Prisma } from 'src/generated/prisma/client';
import { SeatSegmentRange, buildSeatLabel } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';

/** Gate include tree — one query for the staff response (owner, show data, seats). */
export const CHECKIN_INCLUDE = {
  owner: { select: { fullname: true } },
  booking: {
    include: {
      showtime: {
        include: {
          movie: true,
          format: true,
          room: { include: { cinema: true } },
        },
      },
      seats: { include: { seat: true } },
    },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithCheckin = Prisma.TicketGetPayload<{
  include: typeof CHECKIN_INCLUDE;
}>;

/** What the gate sees after a successful scan. */
export interface CheckinResult {
  ticketId: string;
  bookingId: string;
  status: 'used';
  usedAt: string;
  ownerName: string;
  movieTitle: string;
  cinemaName: string;
  roomName: string;
  format: string;
  date: string;
  startTime: string;
  endTime: string;
  seatLabels: string[];
}

/** Row → gate response. Seat labels use the same convention as ticket summaries. */
export function toCheckinResult(
  ticket: TicketWithCheckin,
  segments: Map<string, SeatSegmentRange>,
  usedAt: Date,
): CheckinResult {
  const { booking } = ticket;

  return {
    ticketId: ticket.id,
    bookingId: booking.id,
    status: 'used',
    usedAt: usedAt.toISOString(),
    ownerName: ticket.owner.fullname,
    movieTitle: booking.showtime.movie.title,
    cinemaName: booking.showtime.room.cinema.name,
    roomName: booking.showtime.room.name,
    format: booking.showtime.format.name,
    date: booking.showtime.date.toISOString().slice(0, 10),
    startTime: formatTime(booking.showtime.startTime),
    endTime: formatTime(booking.showtime.endTime),
    seatLabels: booking.seats.map((row) =>
      buildSeatLabel(
        row.seat.rowLabel,
        row.seat.seatNumber,
        segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
      ),
    ),
  };
}
