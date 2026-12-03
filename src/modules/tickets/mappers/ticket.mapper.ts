import type { Prisma } from 'src/generated/prisma/client';
import { SeatSegmentRange, buildSeatLabel } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import {
  BOOKING_DETAIL_INCLUDE,
  toBookingDetail,
} from '../../bookings/mappers/booking-detail.mapper';
import { OPEN_TRANSFER_STATUSES } from '../constants';
import {
  ticketMoneyState,
  visibleTicketPayments,
} from '../utils/ticket-obligation.util';
import type { TicketDetail } from '../interfaces/ticket-detail.interface';
import type { TicketSummary } from '../interfaces/ticket-summary.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Ticket include tree; booking subtree shared with GET /bookings/:id so same
 * order renders identically. Both open rows (waiting for a decision, or waiting
 * for the recipient's payment) **and** the settled row that moved ownership are
 * loaded: the sender of a finished deal may still read their own history, and
 * the mapper picks per viewer. No `take` — a ticket's transfer history is a
 * handful of rows, while a limit would silently drop the viewer's own row after
 * the ticket changed hands twice.
 */
export const TICKET_DETAIL_INCLUDE = {
  booking: { include: BOOKING_DETAIL_INCLUDE },
  transfers: {
    where: { status: { in: [...OPEN_TRANSFER_STATUSES, 'accepted'] } },
    orderBy: { createdAt: 'desc' },
    include: {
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
      // Every charge on the order (booking + transfer kinds) with its
      // refunds: the bucket split and the refund badge resolve settlement
      // identity in memory — one batched load per page, never per card.
      // `settledPaymentId`/`userId` are booking scalars, always selected.
      payments: {
        orderBy: { createdAt: 'desc' },
        include: { refunds: { orderBy: { createdAt: 'desc' } } },
      },
      showtime: {
        include: {
          format: true,
          movie: { include: { ageRating: true } },
          room: { include: { cinema: true } },
        },
      },
    },
  },
  // Card badge + provenance: the open transfer (at most one per ticket, enforced
  // by the partial unique index ticket_transfer_one_open_per_ticket) plus the
  // settled transfer that moved ownership, so a past card can say where the
  // ticket went / came from. Prisma resolves a to-many include in one extra
  // batched query for the whole page — never one per card.
  transfers: {
    where: {
      status: { in: [...OPEN_TRANSFER_STATUSES, 'accepted'] },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      status: true,
      senderId: true,
      recipientId: true,
      // `amount` feeds the transfer obligations; `settledPaymentId`
      // is the refund-target pointer the settlement-identity rule honours.
      amount: true,
      settledPaymentId: true,
      sender: { select: { fullname: true } },
      recipient: { select: { fullname: true } },
    },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithSummary = Prisma.TicketGetPayload<{
  include: typeof TICKET_SUMMARY_INCLUDE;
}>;

/** Person on either side of a transfer (`fullname` → `name` on the wire). */
function toTransferParty(person: {
  id: string;
  fullname: string;
  email: string;
  avatarUrl: string | null;
}) {
  return {
    id: person.id,
    name: person.fullname,
    email: person.email,
    avatarUrl: person.avatarUrl,
  };
}

/**
 * Ticket detail — the booking half is delegated, this function only adds the
 * entitlement half (status, credential, transfer view). `viewerId` picks the
 * view: the owner sees the QR credential plus who they sent the ticket to; the
 * recipient of an open deal sees who sent it, what it costs, and never the
 * credential; the sender of a settled deal sees where it went, since ownership
 * (and every action) has left them.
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
  // `refunds` is money, so it follows the same settlement rule as the summary
  // badge: only charges THIS viewer paid — a recipient never sees the sender's
  // booking-settlement refund, nor the sender a recipient's transfer charge.
  const booking = toBookingDetail(
    ticket.booking,
    segments,
    visibleTicketPayments(ticket, viewerId),
  );
  // The newest open row belongs to the current holder; an accepted row is the
  // settled deal — and only one the viewer was the sender of says anything
  // about a ticket they no longer own.
  const openTransfer = ticket.transfers.find(
    (row) => row.status !== 'accepted',
  );
  const settledSent = ticket.transfers.find(
    (row) => row.status === 'accepted' && row.senderId === viewerId,
  );
  const isOwner = ticket.ownerId === viewerId;
  const canScan = ticket.status === 'active' && !ticket.revokedAt;

  return {
    ...booking,
    ticketId: ticket.id,
    ticketStatus: ticket.status,
    issuedAt: ticket.issuedAt.toISOString(),
    usedAt: ticket.usedAt ? ticket.usedAt.toISOString() : null,
    viewerRole: isOwner ? 'owner' : settledSent ? 'sender' : 'recipient',
    qrToken: isOwner && canScan ? ticket.qrToken : null,
    pendingTransfer:
      isOwner && openTransfer
        ? {
            id: openTransfer.id,
            status: openTransfer.status,
            recipientId: openTransfer.recipientId,
            recipient: toTransferParty(openTransfer.recipient),
            amount: Number(openTransfer.amount),
            paymentExpiresAt:
              openTransfer.paymentExpiresAt?.toISOString() ?? null,
            createdAt: openTransfer.createdAt.toISOString(),
          }
        : null,
    // Gated on the viewer being the row's recipient: the current holder can
    // open a deal of their own, and that offer is none of the sender's business.
    incomingTransfer:
      !isOwner && openTransfer?.recipientId === viewerId
        ? {
            id: openTransfer.id,
            status: openTransfer.status,
            sender: toTransferParty(openTransfer.sender),
            amount: Number(openTransfer.amount),
            paymentExpiresAt:
              openTransfer.paymentExpiresAt?.toISOString() ?? null,
            createdAt: openTransfer.createdAt.toISOString(),
          }
        : null,
    transferredAway: settledSent
      ? {
          id: settledSent.id,
          recipient: toTransferParty(settledSent.recipient),
          amount: Number(settledSent.amount),
          // The settle write is the last one an accepted row ever takes.
          transferredAt: settledSent.updatedAt.toISOString(),
        }
      : null,
  };
}

export function toTicketSummary(
  ticket: TicketWithSummary,
  segments: Map<string, SeatSegmentRange>,
  viewerId: string,
): TicketSummary {
  const { booking } = ticket;
  // The badge is the viewer's own open transfer: a transferred-away row can now
  // carry a pending transfer created by its *new* owner, which is not the
  // viewer's business on a history card.
  const pending =
    ticket.ownerId === viewerId
      ? ticket.transfers.find((row) => row.status !== 'accepted')
      : undefined;
  // Only a transfer the viewer was party to counts as provenance — a settled
  // transfer between two other people says nothing about this viewer's relation
  // to the ticket (it can only appear here through a re-acquired ticket).
  const settled = ticket.transfers.find(
    (row) =>
      row.status === 'accepted' &&
      (row.senderId === viewerId || row.recipientId === viewerId),
  );
  const money = ticketMoneyState(ticket, viewerId);
  return {
    ticketId: ticket.id,
    bookingId: booking.id,
    ticketStatus: ticket.status,
    movieTitle: booking.showtime.movie.title,
    movieSlug: booking.showtime.movie.slug,
    posterUrl: booking.showtime.movie.posterUrl ?? null,
    cinemaName: booking.showtime.room.cinema.name,
    roomName: booking.showtime.room.name,
    roomNameVi: booking.showtime.room.nameVi,
    showtimeDate: toDateKey(booking.showtime.date),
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
    pendingTransfer: pending
      ? { id: pending.id, recipientName: pending.recipient.fullname }
      : null,
    transfer: settled
      ? settled.senderId === viewerId
        ? { direction: 'sent', counterpartyName: settled.recipient.fullname }
        : { direction: 'received', counterpartyName: settled.sender.fullname }
      : null,
    refundStatus: money.refundStatus as TicketSummary['refundStatus'],
    refundAmount: money.refundAmount,
    obligation: money.obligation,
  };
}
