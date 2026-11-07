import type { SupportedLocale } from 'src/common/utils/locale';
import type { NotificationContent } from '../interfaces/notification-content.interface';
import type { NotificationParams } from '../interfaces/notification-params.interface';
import {
  NOTIFICATION_CODES,
  type NotificationCode,
} from '../types/notification-code.type';
import type { NotificationType } from '../types/notification-type.type';
import { formatShowtimeNotice } from './showtime-text.util';

export function isNotificationCode(value: string): value is NotificationCode {
  return (NOTIFICATION_CODES as readonly string[]).includes(value);
}

/** Text variants a template can hold; `en` is canonical. */
interface LocalizedText {
  en: string;
  vn: string;
}

const VIEW_TICKET: LocalizedText = { en: 'View ticket', vn: 'Xem vé' };
const VIEW_MY_TICKETS: LocalizedText = {
  en: 'View my tickets',
  vn: 'Xem vé của tôi',
};
const UNKNOWN_PERSON: LocalizedText = {
  en: 'Someone',
  vn: 'Một người dùng',
};
const UNKNOWN_MOVIE: LocalizedText = {
  en: 'your movie',
  vn: 'phim của bạn',
};
const BOOK_AGAIN: LocalizedText = {
  en: 'Book again',
  vn: 'Đặt lại vé',
};
const VIEW_MOVIE: LocalizedText = { en: 'View movie', vn: 'Xem phim' };

/** Ticket the notice is about; `null` when the row carries no ticket id. */
const ticketHref = (params: NotificationParams) =>
  params.ticketId ? `/tickets/${params.ticketId}` : null;

/** Movie detail; `null` when the row carries no slug. */
const movieHref = (params: NotificationParams) =>
  params.movieSlug ? `/movies/${params.movieSlug}` : null;

/** The same instant rendered for both locales (the row is read in either). */
const showtimeText = (params: NotificationParams) => ({
  en: params.showtimeStartAt
    ? formatShowtimeNotice(params.showtimeStartAt, 'en')
    : '',
  vn: params.showtimeStartAt
    ? formatShowtimeNotice(params.showtimeStartAt, 'vn')
    : '',
});

interface NoticeTemplate {
  type: NotificationType;
  href: (params: NotificationParams) => string | null;
  actionLabel: LocalizedText | null;
  title: LocalizedText;
  /** Message body; `person` and `movie` arrive already resolved. */
  message: (names: {
    person: string;
    movie: string;
    params: NotificationParams;
  }) => LocalizedText;
}

const NOTICE_TEMPLATES: Record<NotificationCode, NoticeTemplate> = {
  payment_success: {
    type: 'success',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Payment successful', vn: 'Thanh toán thành công' },
    message: ({ movie }) => ({
      en: `Your booking for ${movie} is confirmed. Your tickets are ready.`,
      vn: `Đơn đặt vé cho ${movie} đã được xác nhận. Vé của bạn đã sẵn sàng.`,
    }),
  },

  payment_failed: {
    type: 'error',
    // Money was refused, so nothing moved: no CTA, because the seats are only
    // held until the booking window closes and the retry path is the QR page.
    href: () => null,
    actionLabel: null,
    title: { en: 'Payment failed', vn: 'Thanh toán thất bại' },
    message: ({ movie }) => ({
      en: `Your payment for ${movie} could not be completed. No money was taken from your account.`,
      vn: `Thanh toán cho ${movie} không hoàn tất. Bạn chưa bị trừ tiền.`,
    }),
  },

  transfer_received: {
    type: 'info',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Ticket transfer received', vn: 'Đã nhận vé chuyển nhượng' },
    message: ({ person, movie }) => ({
      en: `${person} sent you tickets for ${movie}.`,
      vn: `${person} đã gửi cho bạn vé phim ${movie}.`,
    }),
  },

  transfer_awaiting_payment: {
    type: 'info',
    // The sender still owns the ticket, so the ticket page is the right place:
    // it shows the deal and the (revoked) QR state.
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: {
      en: 'Transfer accepted — awaiting payment',
      vn: 'Đã chấp nhận chuyển nhượng — chờ thanh toán',
    },
    message: ({ person, movie }) => ({
      en: `${person} accepted your transfer of ${movie} tickets. The ticket moves to them as soon as they pay (15 minutes).`,
      vn: `${person} đã chấp nhận yêu cầu chuyển nhượng vé phim ${movie}. Vé sẽ thuộc về họ ngay khi họ thanh toán (15 phút).`,
    }),
  },

  transfer_accepted: {
    type: 'success',
    // Ownership moved: the sender can no longer open this ticket (would 404),
    // so the CTA points at their own ticket list. Fired at settlement, i.e.
    // when the money is in — not when the recipient merely accepted.
    href: () => '/tickets',
    actionLabel: VIEW_MY_TICKETS,
    title: { en: 'Transfer completed', vn: 'Chuyển nhượng hoàn tất' },
    message: ({ person, movie }) => ({
      en: `${person} paid for and received your ${movie} tickets. Your refund is being processed.`,
      vn: `${person} đã thanh toán và nhận vé phim ${movie} của bạn. Khoản hoàn tiền đang được xử lý.`,
    }),
  },

  // The payer's side of `transfer_accepted`: without it the recipient's money
  // leaves and the only feedback is a ticket appearing in their list.
  transfer_payment_success: {
    type: 'success',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: {
      en: 'Transfer payment successful',
      vn: 'Thanh toán chuyển nhượng thành công',
    },
    message: ({ person, movie }) => ({
      en: `You paid ${person} for the ${movie} ticket — it is now yours.`,
      vn: `Bạn đã thanh toán cho ${person} vé phim ${movie} — vé giờ thuộc về bạn.`,
    }),
  },

  transfer_declined: {
    type: 'warning',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Transfer declined', vn: 'Đã từ chối chuyển nhượng' },
    message: ({ person, movie }) => ({
      en: `${person} declined your transfer of ${movie} tickets.`,
      vn: `${person} đã từ chối yêu cầu chuyển nhượng vé phim ${movie} của bạn.`,
    }),
  },

  transfer_cancelled: {
    type: 'info',
    // The recipient never owned the ticket — there is nothing to open.
    href: () => null,
    actionLabel: null,
    title: { en: 'Transfer cancelled', vn: 'Đã hủy chuyển nhượng' },
    message: ({ person, movie }) => ({
      en: `${person} cancelled the transfer of ${movie} tickets.`,
      vn: `${person} đã hủy chuyển nhượng vé phim ${movie}.`,
    }),
  },

  transfer_expired: {
    type: 'warning',
    // The sender still owns the ticket and its QR is live again.
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Transfer expired', vn: 'Chuyển nhượng đã hết hạn' },
    message: ({ person, movie }) => ({
      en: `Your transfer of ${movie} to ${person} expired before it was completed (never accepted, or the payment window closed). Your ticket is active again — send it again if you still want to.`,
      vn: `Yêu cầu chuyển nhượng vé phim ${movie} cho ${person} đã hết hạn trước khi hoàn tất (không được chấp nhận, hoặc hết hạn thanh toán). Vé của bạn đã hoạt động trở lại — hãy gửi lại nếu bạn vẫn muốn.`,
    }),
  },

  transfer_offer_expired: {
    type: 'warning',
    // The recipient never owned the ticket — there is nothing to open.
    href: () => null,
    actionLabel: null,
    title: {
      en: 'Transfer offer expired',
      vn: 'Lời mời chuyển nhượng đã hết hạn',
    },
    message: ({ person, movie }) => ({
      en: `The transfer offer from ${person} for ${movie} expired before it was completed — either you did not accept it in time, or the payment window closed.`,
      vn: `Lời mời nhận vé phim ${movie} từ ${person} đã hết hạn trước khi hoàn tất — có thể bạn chưa kịp nhận, hoặc hết thời gian thanh toán.`,
    }),
  },

  ticket_cancelled: {
    type: 'warning',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Ticket cancelled', vn: 'Đã hủy vé' },
    message: ({ movie }) => ({
      en: `Your ticket for ${movie} was cancelled. Your refund is being processed.`,
      vn: `Vé phim ${movie} của bạn đã bị hủy. Khoản hoàn tiền đang được xử lý.`,
    }),
  },

  booking_expired: {
    type: 'warning',
    // The order is gone, so the useful next step is the movie page.
    href: movieHref,
    actionLabel: BOOK_AGAIN,
    title: { en: 'Booking expired', vn: 'Đơn đặt vé đã hết hạn' },
    message: ({ movie }) => ({
      en: `Your booking for ${movie} expired before payment, so the seats were released.`,
      vn: `Đơn đặt vé phim ${movie} đã hết hạn trước khi thanh toán, ghế đã được trả lại.`,
    }),
  },

  booking_cancelled: {
    type: 'warning',
    // The order is gone, so the useful next step is the movie page.
    href: movieHref,
    actionLabel: BOOK_AGAIN,
    title: { en: 'Booking cancelled', vn: 'Đơn đặt vé đã bị hủy' },
    message: ({ movie }) => ({
      en: `Your booking for ${movie} was cancelled by the cinema, so the seats were released.`,
      vn: `Đơn đặt vé phim ${movie} của bạn đã bị rạp hủy, ghế đã được trả lại.`,
    }),
  },

  ticket_modified: {
    type: 'info',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Ticket updated', vn: 'Vé đã được cập nhật' },
    // A seat-only swap keeps the same showtime; only a reschedule mentions the
    // time, so the message never claims a move that did not happen.
    message: ({ movie, params }) => {
      const showtime = showtimeText(params);
      return params.showtimeStartAt
        ? {
            en: `Your ticket for ${movie} moved to ${showtime.en}.`,
            vn: `Vé phim ${movie} của bạn đã được chuyển sang ${showtime.vn}.`,
          }
        : {
            en: `Your seats for ${movie} were changed.`,
            vn: `Ghế của vé phim ${movie} đã được thay đổi.`,
          };
    },
  },

  showtime_reminder: {
    type: 'info',
    href: ticketHref,
    actionLabel: VIEW_TICKET,
    title: { en: 'Showtime reminder', vn: 'Nhắc giờ chiếu' },
    message: ({ movie, params }) => {
      const showtime = showtimeText(params);
      return {
        en: `Your ticket for ${movie} starts at ${showtime.en}. Arrive a little early.`,
        vn: `Vé phim ${movie} của bạn bắt đầu lúc ${showtime.vn}. Hãy đến sớm một chút.`,
      };
    },
  },

  review_removed: {
    type: 'warning',
    href: movieHref,
    actionLabel: VIEW_MOVIE,
    title: { en: 'Review removed', vn: 'Đánh giá đã bị gỡ' },
    message: ({ movie }) => ({
      en: `A moderator removed your review of ${movie}.`,
      vn: `Quản trị viên đã gỡ đánh giá của bạn về phim ${movie}.`,
    }),
  },

  review_restored: {
    type: 'success',
    href: movieHref,
    actionLabel: VIEW_MOVIE,
    title: { en: 'Review restored', vn: 'Đánh giá đã được khôi phục' },
    message: ({ movie }) => ({
      en: `Your review of ${movie} is published again.`,
      vn: `Đánh giá của bạn về phim ${movie} đã được hiển thị lại.`,
    }),
  },
};

/**
 * Render a notice for one locale. Pure: every locale-dependent string lives in
 * the template tables, and missing display data falls back per locale (never to
 * another language's placeholder).
 */
export function renderNotice(
  code: NotificationCode,
  params: NotificationParams,
  lang: SupportedLocale,
): NotificationContent {
  const template = NOTICE_TEMPLATES[code];
  const movie = params.movieTitle ?? UNKNOWN_MOVIE[lang];
  const person = params.personName ?? UNKNOWN_PERSON[lang];

  return {
    type: template.type,
    title: template.title[lang],
    message: template.message({ person, movie, params })[lang],
    href: template.href(params),
    actionLabel: template.actionLabel?.[lang] ?? null,
  };
}
