import type { Prisma } from 'src/generated/prisma/client';
import { SeatSegmentRange, buildSeatLabel } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import {
  BOOKING_DETAIL_INCLUDE,
  BookingDetail,
  toBookingDetail,
} from '../../bookings/booking-detail.mapper';

/**
 * The relation tree ticket reads load — the booking subtree is shared with
 * `GET /bookings/:id` so the two endpoints cannot render different movies,
 * seats or prices for the same order. The pending transfer (at most one per
 * ticket by construction) rides along for the detail page badge.
 */
export const TICKET_DETAIL_INCLUDE = {
  booking: { include: BOOKING_DETAIL_INCLUDE },
  transfers: {
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
} satisfies Prisma.TicketInclude;

/** Row shape ticket reads fetch, inferred from the include above. */
export type TicketWithDetail = Prisma.TicketGetPayload<{
  include: typeof TICKET_DETAIL_INCLUDE;
}>;

/** Slimmer tree for list endpoints (no combos/foods/contact/payment). */
export const TICKET_SUMMARY_INCLUDE = {
  booking: {
    include: {
      seats: { include: { seat: { include: { seatType: true } } } },
      showtime: {
        include: {
          movie: true,
          room: { include: { cinema: true } },
        },
      },
    },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithSummary = Prisma.TicketGetPayload<{
  include: typeof TICKET_SUMMARY_INCLUDE;
}>;

export interface TicketDetail extends BookingDetail {
  ticketId: string;
  ticketStatus: string;
  issuedAt: string;
  usedAt: string | null;
  /** Raw credential. The signed scan payload (`qrCode`) is set by the service. */
  qrToken: string;
  /**
   * `ticketId.qrToken.signature` — what the frontend renders. Optional so the
   * pure mapper stays secret-free; the service fills it in, the frontend
   * falls back to `qrToken` when it is absent (specs, old clients).
   */
  qrCode?: string;
  pendingTransfer: {
    id: string;
    recipientId: string;
    seatIds: string[];
    transferSnacks: boolean;
    createdAt: string;
  } | null;
}

export interface TicketSummary {
  ticketId: string;
  bookingId: string;
  ticketStatus: string;
  movieTitle: string;
  movieSlug: string;
  posterUrl: string | null;
  cinemaName: string;
  roomName: string;
  showtimeDate: string;
  showtimeStart: string;
  showtimeEnd: string;
  /** Screening format (2D/IMAX/4DX) — lives on the showtime, not the movie:
   * one film plays in several formats across its showtimes. */
  format: string;
  seatLabels: string[];
  seatCount: number;
  totalPrice: number;
}

/**
 * Ticket detail — the booking half is delegated, this function only adds the
 * entitlement half (status, credential, pending transfer). Pure.
 */
export function toTicketDetail(
  ticket: TicketWithDetail,
  segments: Map<string, SeatSegmentRange>,
): TicketDetail {
  const booking = toBookingDetail(ticket.booking, segments);
  const transfer = ticket.transfers[0];

  return {
    ...booking,
    ticketId: ticket.id,
    ticketStatus: ticket.status,
    issuedAt: ticket.issuedAt.toISOString(),
    usedAt: ticket.usedAt ? ticket.usedAt.toISOString() : null,
    qrToken: ticket.qrToken,
    pendingTransfer: transfer
      ? {
          id: transfer.id,
          recipientId: transfer.recipientId,
          seatIds: [...transfer.transferredSeats],
          transferSnacks: transfer.transferSnacks,
          createdAt: transfer.createdAt.toISOString(),
        }
      : null,
  };
}

/** Ticket list row — enough for Upcoming/Past cards, nothing more. Pure. */
export function toTicketSummary(
  ticket: TicketWithSummary,
  segments: Map<string, SeatSegmentRange>,
): TicketSummary {
  const { booking } = ticket;
  return {
    ticketId: ticket.id,
    bookingId: booking.id,
    ticketStatus: ticket.status,
    movieTitle: booking.showtime.movie.title,
    movieSlug: booking.showtime.movie.slug,
    posterUrl: booking.showtime.movie.posterUrl ?? null,
    cinemaName: booking.showtime.room.cinema.name,
    roomName: booking.showtime.room.name,
    showtimeDate: booking.showtime.date.toISOString().slice(0, 10),
    showtimeStart: formatTime(booking.showtime.startTime),
    showtimeEnd: formatTime(booking.showtime.endTime),
    format: booking.showtime.format,
    seatLabels: booking.seats.map((row) =>
      // Labels need the SweetBox segment index — same parity rule as §4.1.
      buildSeatLabel(
        row.seat.rowLabel,
        row.seat.seatNumber,
        segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
      ),
    ),
    seatCount: booking.seats.length,
    totalPrice: Number(booking.totalPrice),
  };
}

/**
 * Combine a showtime's calendar date with its clock time into a real
 * timestamp. `date` is a `@db.Date` (midnight) and `startTime`/`endTime` are
 * `@db.Time` — neither is comparable to "now" on its own.
 */
export function getShowtimeStart(showtime: {
  date: Date;
  startTime: Date;
}): Date {
  return combineDateAndTime(showtime.date, showtime.startTime);
}

export function getShowtimeEnd(showtime: { date: Date; endTime: Date }): Date {
  return combineDateAndTime(showtime.date, showtime.endTime);
}

function combineDateAndTime(date: Date, time: Date): Date {
  const [hours, minutes] = formatTime(time).split(':').map(Number);
  const at = new Date(date);
  at.setHours(hours, minutes, 0, 0);
  return at;
}
