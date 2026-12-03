import type { Prisma } from 'src/generated/prisma/client';
import { buildSeatLabel, SeatSegmentRange } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import type { BookingDetail } from '../interfaces/booking-detail.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/** Booking detail include = single source of truth: mapper type-checks against it so query/mapper can't drift. */
export const BOOKING_DETAIL_INCLUDE = {
  // All kinds, newest first, each carrying its refunds: the `payment` block
  // below still picks the latest `booking` charge (the one that paid for the
  // order — a booking can collect modification top-ups and transfer charges
  // on the same `booking_id`), while `refunds` surfaces every refund attempt
  // across all of them. Per-booking payment sets are tiny, so the include
  // carries every kind without a `take` cap.
  payments: {
    orderBy: { createdAt: 'desc' },
    include: { refunds: { orderBy: { createdAt: 'desc' } } },
  },
  seats: { include: { seat: { include: { seatType: true } } } },
  combos: { include: { combo: true } },
  foods: { include: { foodItem: true } },
  showtime: {
    include: {
      format: true,
      movie: { include: { ageRating: true } },
      room: { include: { cinema: true } },
    },
  },
} satisfies Prisma.BookingInclude;

export type BookingWithDetail = Prisma.BookingGetPayload<{
  include: typeof BOOKING_DETAIL_INCLUDE;
}>;

/**
 * Refund rows across the given payments, newest first — merged because each
 * payment's refunds are only ordered within that payment. `payments` defaults
 * to every charge on the booking; callers that must hide other people's money
 * (ticket detail scopes to the viewer's settlement charges) pass a subset.
 */
export function toBookingRefundEntries(
  payments: BookingWithDetail['payments'],
): BookingDetail['refunds'] {
  return payments
    .flatMap((row) => row.refunds.map((refund) => ({ row, refund })))
    .sort((a, b) => b.refund.createdAt.getTime() - a.refund.createdAt.getTime())
    .map(({ row, refund }) => ({
      id: refund.id,
      amount: Number(refund.amount),
      status: refund.status,
      method: row.method,
      reason: refund.reason ?? null,
      providerRefundId: refund.providerRefundId ?? null,
      createdAt: refund.createdAt.toISOString(),
      completedAt: refund.completedAt ? refund.completedAt.toISOString() : null,
    }));
}

/**
 * Map a booking row (plus the SweetBox segment index) to the API shape
 * (contract §4.11). Pure — no Prisma, no Nest, no I/O.
 *
 * Money and dates cross the boundary here, so every `Decimal`→`number` and
 * `Date`→ISO conversion lives in this one function. `refundPayments` scopes
 * which charges feed `refunds` — every charge by default; the ticket detail
 * passes only the settlement payments the viewer paid.
 */
export function toBookingDetail(
  booking: BookingWithDetail,
  segments: Map<string, SeatSegmentRange>,
  refundPayments: BookingWithDetail['payments'] = booking.payments,
): BookingDetail {
  // Latest `booking`-kind charge — the include carries every kind, so the
  // pick is explicit.
  const payment = booking.payments.find((row) => row.kind === 'booking');
  const refunds = toBookingRefundEntries(refundPayments);

  return {
    id: booking.id,
    status: booking.status,
    totalPrice: Number(booking.totalPrice),
    createdAt: booking.createdAt.toISOString(),
    expiresAt: booking.expiresAt ? booking.expiresAt.toISOString() : null,
    transactionRef: payment?.transactionRef ?? null,
    payment: payment
      ? {
          method: payment.method,
          status: payment.status,
          reason: payment.reason ?? null,
        }
      : null,
    showtime: {
      id: booking.showtime.id,
      date: toDateKey(booking.showtime.date),
      startTime: formatTime(booking.showtime.startTime),
      endTime: formatTime(booking.showtime.endTime),
      format: booking.showtime.format.name,
      movie: {
        id: booking.showtime.movie.id,
        title: booking.showtime.movie.title,
        slug: booking.showtime.movie.slug,
        posterUrl: booking.showtime.movie.posterUrl ?? null,
        duration: booking.showtime.movie.duration ?? null,
        ageRating: booking.showtime.movie.ageRating?.name ?? null,
      },
      cinema: {
        id: booking.showtime.room.cinema.id,
        name: booking.showtime.room.cinema.name,
        address: booking.showtime.room.cinema.address,
      },
      room: {
        id: booking.showtime.room.id,
        name: booking.showtime.room.name,
        nameVi: booking.showtime.room.nameVi,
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
    contact: booking.contactName
      ? {
          name: booking.contactName,
          email: booking.contactEmail ?? '',
          phone: booking.contactPhone ?? '',
        }
      : null,
    refunds,
  };
}
