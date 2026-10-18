import type { Prisma } from 'src/generated/prisma/client';
import { SeatSegmentRange, buildSeatLabel } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import {
  BOOKING_DETAIL_INCLUDE,
  BookingDetail,
  toBookingDetail,
} from '../../bookings/mappers/booking-detail.mapper';

/** Ticket include tree; booking subtree shared with GET /bookings/:id so same order renders identically (+≤1 pending transfer badge). */
export const TICKET_DETAIL_INCLUDE = {
  booking: { include: BOOKING_DETAIL_INCLUDE },
  transfers: {
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' },
    take: 1,
    include: {
      seats: { select: { seatId: true } },
      sender: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
      recipient: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
    },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithDetail = Prisma.TicketGetPayload<{
  include: typeof TICKET_DETAIL_INCLUDE;
}>;

export const TICKET_SUMMARY_INCLUDE = {
  booking: {
    include: {
      seats: { include: { seat: { include: { seatType: true } } } },
      showtime: {
        include: {
          format: true,
          movie: { include: { ageRating: true } },
          room: { include: { cinema: true } },
        },
      },
    },
  },
  // Card badge: at most one open transfer per ticket (partial unique index
  // ticket_transfer_one_pending_per_ticket). Prisma resolves a to-many include
  // in one extra batched query for the whole page — never one per card.
  transfers: {
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { id: true, recipient: { select: { fullname: true } } },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithSummary = Prisma.TicketGetPayload<{
  include: typeof TICKET_SUMMARY_INCLUDE;
}>;

/** Person on either side of a transfer (`fullname` → `name` on the wire). */
export interface TicketTransferParty {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface TicketDetail extends BookingDetail {
  ticketId: string;
  ticketStatus: string;
  issuedAt: string;
  usedAt: string | null;
  /**
   * Which side of the ticket this payload was shaped for. A pending transfer is
   * readable by its recipient (they need the movie/seats/price to decide), but
   * the credential stays owner-only until they accept.
   */
  viewerRole: 'owner' | 'recipient';
  /**
   * Raw credential — present only when the viewer could actually scan it:
   * owner **and** a usable ticket (`active`, not revoked). `null` for a pending
   * recipient (not theirs yet) and for every dead entitlement (used / expired /
   * refunded / cancelled / mid-transfer), so a dead QR can never be rendered —
   * the gate would reject it anyway.
   */
  qrToken: string | null;
  /**
   * `ticketId.qrToken.signature` — what the frontend renders. Optional so the
   * pure mapper stays secret-free; the service fills it in only when the mapper
   * kept `qrToken` (the frontend falls back to `qrToken` when it is absent).
   */
  qrCode?: string;
  /** Owner view — the open transfer this owner sent to someone else. */
  pendingTransfer: {
    id: string;
    recipientId: string;
    recipient: TicketTransferParty;
    seatIds: string[];
    transferSnacks: boolean;
    createdAt: string;
  } | null;
  /** Recipient view — the open transfer this viewer has to accept/decline. */
  incomingTransfer: {
    id: string;
    sender: TicketTransferParty;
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
  /**
   * Badge data for the list card — the open transfer this ticket is currently
   * in (≤1 by the partial unique index), `null` when the ticket is free.
   */
  pendingTransfer: { id: string; recipientName: string } | null;
}

/**
 * Ticket detail — the booking half is delegated, this function only adds the
 * entitlement half (status, credential, transfer view). `viewerId` picks the
 * view: the owner sees the QR credential plus who they sent the ticket to; a
 * pending recipient sees who sent it and never the credential.
 *
 * The credential is gated on usability, not just ownership: once the ticket is
 * used/expired/refunded (or mid-transfer, which revokes it) there is nothing
 * scannable left, so `qrToken` is `null` and the service skips `qrCode`.
 */
export function toTicketDetail(
  ticket: TicketWithDetail,
  segments: Map<string, SeatSegmentRange>,
  viewerId: string,
): TicketDetail {
  const booking = toBookingDetail(ticket.booking, segments);
  const transfer = ticket.transfers[0];
  const isOwner = ticket.ownerId === viewerId;
  const canScan = ticket.status === 'active' && !ticket.revokedAt;

  return {
    ...booking,
    ticketId: ticket.id,
    ticketStatus: ticket.status,
    issuedAt: ticket.issuedAt.toISOString(),
    usedAt: ticket.usedAt ? ticket.usedAt.toISOString() : null,
    viewerRole: isOwner ? 'owner' : 'recipient',
    qrToken: isOwner && canScan ? ticket.qrToken : null,
    pendingTransfer:
      isOwner && transfer
        ? {
            id: transfer.id,
            recipientId: transfer.recipientId,
            recipient: {
              id: transfer.recipient.id,
              name: transfer.recipient.fullname,
              email: transfer.recipient.email,
              avatarUrl: transfer.recipient.avatarUrl,
            },
            seatIds: transfer.seats.map((seat) => seat.seatId),
            transferSnacks: transfer.transferSnacks,
            createdAt: transfer.createdAt.toISOString(),
          }
        : null,
    incomingTransfer:
      !isOwner && transfer
        ? {
            id: transfer.id,
            sender: {
              id: transfer.sender.id,
              name: transfer.sender.fullname,
              email: transfer.sender.email,
              avatarUrl: transfer.sender.avatarUrl,
            },
            seatIds: transfer.seats.map((seat) => seat.seatId),
            transferSnacks: transfer.transferSnacks,
            createdAt: transfer.createdAt.toISOString(),
          }
        : null,
  };
}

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
    format: booking.showtime.format.name,
    seatLabels: booking.seats.map((row) =>
      buildSeatLabel(
        row.seat.rowLabel,
        row.seat.seatNumber,
        segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
      ),
    ),
    seatCount: booking.seats.length,
    totalPrice: Number(booking.totalPrice),
    pendingTransfer: ticket.transfers[0]
      ? {
          id: ticket.transfers[0].id,
          recipientName: ticket.transfers[0].recipient.fullname,
        }
      : null,
  };
}
