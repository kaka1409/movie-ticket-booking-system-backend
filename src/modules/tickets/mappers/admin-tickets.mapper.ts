import type { Prisma } from 'src/generated/prisma/client';
import { TICKET_DETAIL_INCLUDE, TICKET_SUMMARY_INCLUDE } from './ticket.mapper';
import type { AdminTicketDetail } from '../interfaces/admin-ticket-detail.interface';
import type { AdminTicketSummary } from '../interfaces/admin-ticket.interface';
import type { SeatSegmentRange } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import { toBookingDetail } from '../../bookings/mappers/booking-detail.mapper';
import type { BookingDetail } from '../../bookings/interfaces/booking-detail.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Admin list row: current owner + buyer + showtime context. `transfers` rides
 * the summary include so an open deal shows as a flag, never as user-facing
 * provenance (the viewer here is staff, not a party).
 */
export const ADMIN_TICKET_LIST_INCLUDE = {
  owner: { select: { id: true, fullname: true, email: true, avatarUrl: true } },
  booking: {
    include: {
      user: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
      ...TICKET_SUMMARY_INCLUDE.booking.include,
    },
  },
  transfers: TICKET_SUMMARY_INCLUDE.transfers,
} satisfies Prisma.TicketInclude;

export type AdminTicketWithSummary = Prisma.TicketGetPayload<{
  include: typeof ADMIN_TICKET_LIST_INCLUDE;
}>;

/**
 * Admin detail: ticket + owner + the booking core (same include the user
 * detail uses, so `toBookingDetail` renders it identically) + every transfer
 * with both parties and their payment attempts. `qrToken` is never selected —
 * staff support reads do not need the scan credential.
 */
export const ADMIN_TICKET_DETAIL_INCLUDE = {
  owner: { select: { id: true, fullname: true, email: true, avatarUrl: true } },
  booking: { include: TICKET_DETAIL_INCLUDE.booking.include },
  transfers: {
    orderBy: { createdAt: 'desc' },
    include: {
      sender: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
      recipient: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  },
} satisfies Prisma.TicketInclude;

export type AdminTicketWithDetail = Prisma.TicketGetPayload<{
  include: typeof ADMIN_TICKET_DETAIL_INCLUDE;
}>;

/** Row → admin ticket table line. */
export function toAdminTicketSummary(
  ticket: AdminTicketWithSummary,
): AdminTicketSummary {
  const { booking } = ticket;
  const openTransfer = ticket.transfers.find(
    (row) => row.status === 'pending' || row.status === 'awaiting_payment',
  );
  return {
    id: ticket.id,
    status: ticket.status,
    issuedAt: ticket.issuedAt.toISOString(),
    usedAt: ticket.usedAt ? ticket.usedAt.toISOString() : null,
    revokedAt: ticket.revokedAt ? ticket.revokedAt.toISOString() : null,
    owner: {
      id: ticket.owner.id,
      fullname: ticket.owner.fullname,
      email: ticket.owner.email,
      avatarUrl: ticket.owner.avatarUrl,
    },
    buyer: {
      id: booking.user.id,
      fullname: booking.user.fullname,
      email: booking.user.email,
      avatarUrl: booking.user.avatarUrl,
    },
    booking: {
      id: booking.id,
      status: booking.status,
      totalPrice: Number(booking.totalPrice),
    },
    showtime: {
      id: booking.showtime.id,
      date: toDateKey(booking.showtime.date),
      startTime: formatTime(booking.showtime.startTime),
      movie: {
        id: booking.showtime.movie.id,
        title: booking.showtime.movie.title,
        slug: booking.showtime.movie.slug,
        posterUrl: booking.showtime.movie.posterUrl,
      },
      cinemaName: booking.showtime.room.cinema.name,
      roomName: booking.showtime.room.name,
      roomNameVi: booking.showtime.room.nameVi,
    },
    seatCount: booking.seats.length,
    hasOpenTransfer: Boolean(openTransfer),
  };
}

/** Detail → admin payload; the booking core reuses the user-facing mapper verbatim. */
export function toAdminTicketDetail(
  ticket: AdminTicketWithDetail,
  segments: Map<string, SeatSegmentRange>,
): AdminTicketDetail {
  const bookingDetail: BookingDetail = toBookingDetail(
    ticket.booking,
    segments,
  );
  return {
    id: ticket.id,
    status: ticket.status,
    issuedAt: ticket.issuedAt.toISOString(),
    usedAt: ticket.usedAt ? ticket.usedAt.toISOString() : null,
    revokedAt: ticket.revokedAt ? ticket.revokedAt.toISOString() : null,
    reminderSentAt: ticket.reminderSentAt
      ? ticket.reminderSentAt.toISOString()
      : null,
    owner: {
      id: ticket.owner.id,
      fullname: ticket.owner.fullname,
      email: ticket.owner.email,
      avatarUrl: ticket.owner.avatarUrl,
    },
    booking: bookingDetail,
    transfers: ticket.transfers.map((transfer) => ({
      id: transfer.id,
      status: transfer.status,
      amount: Number(transfer.amount),
      paymentExpiresAt: transfer.paymentExpiresAt
        ? transfer.paymentExpiresAt.toISOString()
        : null,
      createdAt: transfer.createdAt.toISOString(),
      sender: {
        id: transfer.sender.id,
        fullname: transfer.sender.fullname,
        email: transfer.sender.email,
        avatarUrl: transfer.sender.avatarUrl,
      },
      recipient: {
        id: transfer.recipient.id,
        fullname: transfer.recipient.fullname,
        email: transfer.recipient.email,
        avatarUrl: transfer.recipient.avatarUrl,
      },
      payments: transfer.payments.map((payment) => ({
        id: payment.id,
        kind: payment.kind,
        method: payment.method,
        status: payment.status,
        amount: Number(payment.amount),
        transactionRef: payment.transactionRef,
        paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        createdAt: payment.createdAt.toISOString(),
      })),
    })),
  };
}
