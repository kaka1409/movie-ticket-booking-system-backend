import type { Prisma } from 'src/generated/prisma/client';
import { buildSeatLabel, SeatSegmentRange } from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';

/**
 * The exact relation tree `GET /bookings/:id` loads — single source of truth
 * for both the query and this mapper. If the two ever drift apart,
 * `BookingWithDetail` (below) stops type-checking, so the mapper cannot
 * silently read a field the query no longer selects.
 */
export const BOOKING_DETAIL_INCLUDE = {
  // `kind` + latest-first: a booking can collect extra payments from a later
  // modification, and the status pages must keep showing the payment that
  // actually paid for the booking, not the newest top-up.
  payments: {
    where: { kind: 'booking' },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  seats: { include: { seat: { include: { seatType: true } } } },
  combos: { include: { combo: true } },
  foods: { include: { foodItem: true } },
  showtime: {
    include: {
      movie: true,
      room: { include: { cinema: true } },
    },
  },
} satisfies Prisma.BookingInclude;

/** The row shape `getBookingDetail` fetches, inferred from the include above. */
export type BookingWithDetail = Prisma.BookingGetPayload<{
  include: typeof BOOKING_DETAIL_INCLUDE;
}>;

export interface BookingDetail {
  id: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  expiresAt: string | null;
  transactionRef: string | null;
  payment: {
    method: string;
    status: string;
    reason: string | null;
  } | null;
  showtime: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    format: string;
    movie: {
      id: string;
      title: string;
      slug: string;
      posterUrl: string | null;
      duration: number | null;
      ageRating: string | null;
    };
    cinema: { id: string; name: string; address: string };
    room: { id: string; name: string };
  };
  seats: { id: string; label: string; type: string; price: number }[];
  combos: { id: string; name: string; quantity: number; price: number }[];
  foods: { id: string; name: string; quantity: number; price: number }[];
  contact: { name: string; email: string; phone: string } | null;
}

/**
 * Map a booking row (plus the SweetBox segment index) to the API shape
 * (contract §4.11). Pure — no Prisma, no Nest, no I/O.
 *
 * Money and dates cross the boundary here, so every `Decimal`→`number` and
 * `Date`→ISO conversion lives in this one function.
 */
export function toBookingDetail(
  booking: BookingWithDetail,
  segments: Map<string, SeatSegmentRange>,
): BookingDetail {
  // `payments` is filtered + limited to 1 by BOOKING_DETAIL_INCLUDE, so index 0
  // is the payment that paid for this booking (never a later modification top-up).
  const payment = booking.payments[0];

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
      date: booking.showtime.date.toISOString().slice(0, 10),
      startTime: formatTime(booking.showtime.startTime),
      endTime: formatTime(booking.showtime.endTime),
      format: booking.showtime.format,
      movie: {
        id: booking.showtime.movie.id,
        title: booking.showtime.movie.title,
        slug: booking.showtime.movie.slug,
        posterUrl: booking.showtime.movie.posterUrl ?? null,
        duration: booking.showtime.movie.duration ?? null,
        ageRating: booking.showtime.movie.ageRating ?? null,
      },
      cinema: {
        id: booking.showtime.room.cinema.id,
        name: booking.showtime.room.cinema.name,
        address: booking.showtime.room.cinema.address,
      },
      room: {
        id: booking.showtime.room.id,
        name: booking.showtime.room.name,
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
      price: Number(row.combo.price),
    })),
    foods: booking.foods.map((row) => ({
      id: row.foodItem.id,
      name: row.foodItem.name,
      quantity: row.quantity,
      price: Number(row.foodItem.price),
    })),
    contact: booking.contactName
      ? {
          name: booking.contactName,
          email: booking.contactEmail ?? '',
          phone: booking.contactPhone ?? '',
        }
      : null,
  };
}
