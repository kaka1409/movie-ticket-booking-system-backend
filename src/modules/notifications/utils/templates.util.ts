import type { SupportedLocale } from 'src/common/utils/locale';
import type { NotificationContent } from '../interfaces/notification-content.interface';
import type { NotificationParams } from '../interfaces/notification-params.interface';
import {
  NOTIFICATION_CODES,
  type NotificationCode,
} from '../types/notification-code.type';
import type { NotificationType } from '../types/notification-type.type';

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

/** Ticket the notice is about; `null` when the row carries no ticket id. */
const ticketHref = (params: NotificationParams) =>
  params.ticketId ? `/tickets/${params.ticketId}` : null;

interface NoticeTemplate {
  type: NotificationType;
  href: (params: NotificationParams) => string | null;
  actionLabel: LocalizedText | null;
  title: LocalizedText;
  /** Message body; `person` and `movie` arrive already resolved. */
  message: (names: { person: string; movie: string }) => LocalizedText;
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
    message: template.message({ person, movie })[lang],
    href: template.href(params),
    actionLabel: template.actionLabel?.[lang] ?? null,
  };
}
