import {
  buildSeatLabel,
  type SeatSegmentRange,
} from 'src/common/utils/seat-label';
import { formatTime } from 'src/common/utils/format-time';
import { toDateKey } from 'src/common/utils/date-key.util';
import { pickLocaleText } from 'src/common/utils/locale';
import type { BookingEticketSource } from '../interfaces/booking-eticket-source.interface';
import type { BookingETicketPayload } from '../types/eticket-payload.type';

/**
 * Booking settle read → the `EmailMessage.payload` snapshot. Pure: the
 * service passes the row `getBookingEticketSource` returned inside the
 * transaction, plus the freshly minted ticket id and the order reference.
 *
 * E-tickets render in Vietnamese (`'vn'`): the User model carries no locale
 * preference, and PrimeSeat is a VN-first product — so room names resolve
 * `nameVi → name` here at snapshot time, matching what the recipient reads.
 */
export function toBookingETicketPayload(
  source: BookingEticketSource,
  ticketId: string,
  bookingReference: string,
): BookingETicketPayload {
  const segments = new Map<string, SeatSegmentRange>();
  for (const config of source.showtime.room.seatConfigs) {
    for (let n = config.segmentStart; n <= config.segmentEnd; n++) {
      segments.set(`${config.rowLabel}-${n}`, {
        segmentStart: config.segmentStart,
        segmentEnd: config.segmentEnd,
      });
    }
  }

  // Deterministic order for the email's seat list: row label, then number.
  const seatLabels = [...source.seats]
    .sort(
      (a, b) =>
        a.seat.rowLabel.localeCompare(b.seat.rowLabel) ||
        a.seat.seatNumber - b.seat.seatNumber,
    )
    .map((row) =>
      buildSeatLabel(
        row.seat.rowLabel,
        row.seat.seatNumber,
        segments.get(`${row.seat.rowLabel}-${row.seat.seatNumber}`),
      ),
    );

  const room = source.showtime.room;
  return {
    movieTitle: source.showtime.movie.title,
    cinemaName: room.cinema.name,
    roomName: pickLocaleText(room.name, room.nameVi, 'vn') ?? room.name,
    seatLabels,
    showtimeDate: toDateKey(source.showtime.date),
    showtimeStart: formatTime(source.showtime.startTime),
    totalAmount: Math.round(Number(source.totalPrice)),
    ticketId,
    bookingId: source.id,
    bookingReference,
  };
}

/**
 * Runtime guard for `EmailMessage.payload` (a `Json` column — no schema
 * enforcement). Returns the payload only when every field the template
 * needs is present with the right primitive shape; anything else is a
 * corrupt row the worker must fail, not guess at.
 */
export function parseBookingETicketPayload(
  value: unknown,
): BookingETicketPayload | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const payload = value as Record<string, unknown>;
  const isString = (field: unknown) => typeof field === 'string';
  const seatLabels = payload.seatLabels;
  if (
    !isString(payload.movieTitle) ||
    !isString(payload.cinemaName) ||
    !isString(payload.roomName) ||
    !isString(payload.showtimeDate) ||
    !isString(payload.showtimeStart) ||
    !isString(payload.ticketId) ||
    !isString(payload.bookingId) ||
    !isString(payload.bookingReference) ||
    typeof payload.totalAmount !== 'number' ||
    !Array.isArray(seatLabels) ||
    !seatLabels.every((label) => typeof label === 'string')
  ) {
    return null;
  }
  return payload as unknown as BookingETicketPayload;
}

/** 'YYYY-MM-DD' wall-clock key → 'Th 6, 15/01/2025'-style vi-VN label. */
export function formatETicketDate(dateKey: string): string {
  // Parse as UTC midnight: the key encodes a wall-clock day, not an instant,
  // and `timeZone: 'UTC'` keeps the formatter from shifting it.
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

/** Whole-VND amount → '125.000 ₫' (vi-VN currency, no minor units). */
export function formatETicketMoney(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}
