import type { SupportedLocale } from 'src/common/utils/locale';
import type { BookingETicketParams } from './interfaces/booking-eticket-params.interface';
import type { RenderedEmail } from './interfaces/rendered-email.interface';
import { escapeHtml } from './utils/html.util';
import { renderEmailShell } from './utils/layout.util';

const COPY = {
  en: {
    subject: (movieTitle: string) => `Your PrimeSeat e-ticket: ${movieTitle}`,
    title: 'Your e-ticket',
    intro: (movieTitle: string) =>
      `Your booking for ${movieTitle} is confirmed. Show this email's ticket link at the cinema entrance — the QR code inside is your ticket.`,
    labels: {
      movie: 'Movie',
      cinema: 'Cinema',
      room: 'Screen',
      seats: 'Seats',
      showtime: 'Showtime',
      total: 'Total paid',
      reference: 'Booking reference',
    },
    cta: 'Open my ticket',
    footer:
      'PrimeSeat — keep this email until the show; the QR code is scanned at the entrance.',
  },
  vn: {
    subject: (movieTitle: string) => `Vé điện tử PrimeSeat: ${movieTitle}`,
    title: 'Vé điện tử của bạn',
    intro: (movieTitle: string) =>
      `Đơn đặt vé phim ${movieTitle} của bạn đã được xác nhận. Xuất trình liên kết vé trong email này tại cổng rạp — mã QR bên trong chính là vé của bạn.`,
    labels: {
      movie: 'Phim',
      cinema: 'Rạp',
      room: 'Phòng chiếu',
      seats: 'Ghế',
      showtime: 'Suất chiếu',
      total: 'Tổng thanh toán',
      reference: 'Mã đơn',
    },
    cta: 'Mở vé của tôi',
    footer:
      'PrimeSeat — hãy giữ email này đến giờ chiếu; mã QR được quét tại cổng vào.',
  },
} as const;

interface DetailRow {
  label: string;
  value: string;
}

function renderDetailRows(rows: DetailRow[]): string {
  return rows
    .map(
      (row) => `
      <tr>
        <td style="padding:6px 0;color:#8a8a8a;font-size:13px;width:140px;vertical-align:top;">${escapeHtml(row.label)}</td>
        <td style="padding:6px 0;color:#ffffff;font-size:14px;font-weight:bold;">${escapeHtml(row.value)}</td>
      </tr>`,
    )
    .join('');
}

/**
 * Render the post-payment e-ticket email for one locale. Pure: no I/O. The
 * worker formats `showtimeDate`/`totalAmount` for the recipient's locale before
 * calling, so this template never does date/money math.
 */
export function renderBookingETicket(
  params: BookingETicketParams,
  lang: SupportedLocale,
): RenderedEmail {
  const copy = COPY[lang];
  const showtime = `${params.showtimeDate} · ${params.showtimeStart}`;
  const rows: DetailRow[] = [
    { label: copy.labels.movie, value: params.movieTitle },
    { label: copy.labels.cinema, value: params.cinemaName },
    { label: copy.labels.room, value: params.roomName },
    { label: copy.labels.seats, value: params.seatLabels.join(', ') },
    { label: copy.labels.showtime, value: showtime },
    { label: copy.labels.total, value: params.totalAmount },
    { label: copy.labels.reference, value: params.bookingReference },
  ];

  const html = renderEmailShell({
    lang,
    title: copy.title,
    bodyHtml: `
      <p style="margin:0 0 16px;color:#d4d4d4;font-size:14px;line-height:1.6;">${escapeHtml(copy.intro(params.movieTitle))}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #2e2e2e;">
        ${renderDetailRows(rows)}
      </table>`,
    ctaUrl: params.ticketUrl,
    ctaLabel: copy.cta,
    footerText: copy.footer,
  });

  const text = [
    copy.intro(params.movieTitle),
    '',
    ...rows.map((row) => `${row.label}: ${row.value}`),
    '',
    `${copy.cta}: ${params.ticketUrl}`,
    '',
    copy.footer,
  ].join('\n');

  return {
    subject: copy.subject(params.movieTitle),
    html,
    text,
  };
}
