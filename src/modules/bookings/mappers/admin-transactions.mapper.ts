import type { Prisma } from 'src/generated/prisma/client';
import { BOOKING_DETAIL_INCLUDE } from './booking-detail.mapper';
import { SeatSegmentRange, buildSeatLabel } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import type { AdminTransactionSummary } from '../interfaces/admin-transaction.interface';
import type { AdminTransactionDetail } from '../interfaces/admin-transaction-detail.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * List row: booking + latest booking-kind payment + ticket state. `seats` is
 * loaded as ids only — the table shows a count, labels live on the detail.
 */
export const ADMIN_TRANSACTION_INCLUDE = {
  user: { select: { id: true, fullname: true, email: true, avatarUrl: true } },
  showtime: {
    select: {
      id: true,
      date: true,
      startTime: true,
      movie: {
        select: { id: true, title: true, slug: true, posterUrl: true },
      },
      room: {
        select: {
          name: true,
          nameVi: true,
          cinema: { select: { name: true } },
        },
      },
    },
  },
  payments: {
    where: { kind: 'booking' },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  ticket: { select: { id: true, status: true, usedAt: true } },
  seats: { select: { seatId: true } },
} satisfies Prisma.BookingInclude;

export type AdminTransactionWithSummary = Prisma.BookingGetPayload<{
  include: typeof ADMIN_TRANSACTION_INCLUDE;
}>;

/**
 * Detail: the booking core mirrors `BOOKING_DETAIL_INCLUDE`, but payments are
 * unfiltered (a booking collects transfer charges too) and carry their
 * refunds; the ticket adds owner + transfer rows. `qrToken` is never selected.
 */
export const ADMIN_TRANSACTION_DETAIL_INCLUDE = {
  ...BOOKING_DETAIL_INCLUDE,
  user: { select: { id: true, fullname: true, email: true, avatarUrl: true } },
  payments: {
    orderBy: { createdAt: 'desc' },
    include: { refunds: { orderBy: { createdAt: 'desc' } } },
  },
  ticket: {
    select: {
      id: true,
      status: true,
      issuedAt: true,
      usedAt: true,
      revokedAt: true,
      reminderSentAt: true,
      ownerId: true,
      owner: {
        select: { id: true, fullname: true, email: true, avatarUrl: true },
      },
      transfers: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          amount: true,
          paymentExpiresAt: true,
          createdAt: true,
          senderId: true,
          recipientId: true,
        },
      },
    },
  },
} satisfies Prisma.BookingInclude;

export type AdminTransactionWithDetail = Prisma.BookingGetPayload<{
  include: typeof ADMIN_TRANSACTION_DETAIL_INCLUDE;
}>;

/** Row → admin table line. Money/Decimal→number and Date→ISO live here only. */
export function toAdminTransactionSummary(
  booking: AdminTransactionWithSummary,
): AdminTransactionSummary {
  const payment = booking.payments[0];
  return {
    id: booking.id,
    status: booking.status,
    totalPrice: Number(booking.totalPrice),
    createdAt: booking.createdAt.toISOString(),
    contact: {
      name: booking.contactName,
      email: booking.contactEmail,
      phone: booking.contactPhone,
    },
    customer: {
      id: booking.user.id,
      fullname: booking.user.fullname,
      email: booking.user.email,
      avatarUrl: booking.user.avatarUrl,
    },
    movie: {
      id: booking.showtime.movie.id,
      title: booking.showtime.movie.title,
      slug: booking.showtime.movie.slug,
      posterUrl: booking.showtime.movie.posterUrl,
    },
    showtime: {
      id: booking.showtime.id,
      date: toDateKey(booking.showtime.date),
      startTime: formatTime(booking.showtime.startTime),
      cinemaName: booking.showtime.room.cinema.name,
      roomName: booking.showtime.room.name,
      roomNameVi: booking.showtime.room.nameVi,
    },
    seatCount: booking.seats.length,
    payment: payment
      ? {
          id: payment.id,
          method: payment.method,
          status: payment.status,
          reason: payment.reason,
          transactionRef: payment.transactionRef,
          paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        }
      : null,
    ticket: booking.ticket
      ? {
          id: booking.ticket.id,
          status: booking.ticket.status,
          usedAt: booking.ticket.usedAt
            ? booking.ticket.usedAt.toISOString()
            : null,
        }
      : null,
  };
}

/** Detail → admin payload; `segments` feeds SweetBox seat labels like the user detail. */
export function toAdminTransactionDetail(
  booking: AdminTransactionWithDetail,
  segments: Map<string, SeatSegmentRange>,
): AdminTransactionDetail {
  const showtime = booking.showtime;
  return {
    id: booking.id,
    status: booking.status,
    totalPrice: Number(booking.totalPrice),
    createdAt: booking.createdAt.toISOString(),
    expiresAt: booking.expiresAt ? booking.expiresAt.toISOString() : null,
    contact: {
      name: booking.contactName,
      email: booking.contactEmail,
      phone: booking.contactPhone,
    },
    customer: {
      id: booking.user.id,
      fullname: booking.user.fullname,
      email: booking.user.email,
      avatarUrl: booking.user.avatarUrl,
    },
    showtime: {
      id: showtime.id,
      date: toDateKey(showtime.date),
      startTime: formatTime(showtime.startTime),
      endTime: formatTime(showtime.endTime),
      format: showtime.format.name,
      movie: {
        id: showtime.movie.id,
        title: showtime.movie.title,
        slug: showtime.movie.slug,
        posterUrl: showtime.movie.posterUrl,
        duration: showtime.movie.duration,
        ageRating: showtime.movie.ageRating?.name ?? null,
      },
      cinema: {
        id: showtime.room.cinema.id,
        name: showtime.room.cinema.name,
        address: showtime.room.cinema.address,
      },
      room: {
        id: showtime.room.id,
        name: showtime.room.name,
        nameVi: showtime.room.nameVi,
      },
    },
    seats: booking.seats.map((row) => ({
      id: row.seat.id,
      label: buildSeatLabel(
        row.seat.rowLabel,
        row.seat.seatNumber,
        segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
      ),
      type: row.seat.seatType.name,
      price: Number(row.price),
    })),
    combos: booking.combos.map((row) => ({
      id: row.combo.id,
      name: row.combo.name,
      quantity: row.quantity,
      price: Number(row.price),
    })),
    foods: booking.foods.map((row) => ({
      id: row.foodItem.id,
      name: row.foodItem.name,
      quantity: row.quantity,
      price: Number(row.price),
    })),
    payments: booking.payments.map((payment) => ({
      id: payment.id,
      kind: payment.kind,
      method: payment.method,
      status: payment.status,
      reason: payment.reason,
      amount: Number(payment.amount),
      transactionRef: payment.transactionRef,
      providerTransactionId: payment.providerTransactionId,
      paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
      expiresAt: payment.expiresAt ? payment.expiresAt.toISOString() : null,
      createdAt: payment.createdAt.toISOString(),
      refunds: payment.refunds.map((refund) => ({
        id: refund.id,
        amount: Number(refund.amount),
        status: refund.status,
        reason: refund.reason,
        createdAt: refund.createdAt.toISOString(),
      })),
    })),
    ticket: booking.ticket
      ? {
          id: booking.ticket.id,
          status: booking.ticket.status,
          issuedAt: booking.ticket.issuedAt.toISOString(),
          usedAt: booking.ticket.usedAt
            ? booking.ticket.usedAt.toISOString()
            : null,
          revokedAt: booking.ticket.revokedAt
            ? booking.ticket.revokedAt.toISOString()
            : null,
          owner: {
            id: booking.ticket.owner.id,
            fullname: booking.ticket.owner.fullname,
            email: booking.ticket.owner.email,
            avatarUrl: booking.ticket.owner.avatarUrl,
          },
          transfers: booking.ticket.transfers.map((transfer) => ({
            id: transfer.id,
            status: transfer.status,
            amount: Number(transfer.amount),
            paymentExpiresAt: transfer.paymentExpiresAt
              ? transfer.paymentExpiresAt.toISOString()
              : null,
            createdAt: transfer.createdAt.toISOString(),
            senderId: transfer.senderId,
            recipientId: transfer.recipientId,
          })),
        }
      : null,
  };
}
