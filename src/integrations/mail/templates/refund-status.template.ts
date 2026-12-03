import type { SupportedLocale } from 'src/common/utils/locale';
import type { RefundStatusParams } from './interfaces/refund-status-params.interface';
import type { RenderedEmail } from './interfaces/rendered-email.interface';
import { escapeHtml } from './utils/html.util';
import { renderEmailShell } from './utils/layout.util';

const COPY = {
  en: {
    subject: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded'
        ? 'Your PrimeSeat refund succeeded'
        : 'Your PrimeSeat refund failed',
    title: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded' ? 'Refund succeeded' : 'Refund failed',
    intro: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded'
        ? 'Good news — your PrimeSeat refund has been processed. The amount below is on its way back to your original payment method.'
        : 'We could not complete your PrimeSeat refund. Our team has been notified; if the amount does not return shortly, please contact support.',
    labels: {
      amount: 'Refund amount',
      status: 'Status',
      reason: 'Reason',
      reference: 'Order reference',
      processedAt: 'Processed at',
      note: 'Note',
    },
    statusText: { succeeded: 'Succeeded', failed: 'Failed' } as const,
    reasons: {
      user_cancelled: 'Cancelled by you',
      admin_cancelled: 'Cancelled by PrimeSeat',
      payment_after_expiry: 'Payment arrived after the booking expired',
      duplicate_payment: 'Duplicate payment',
      transfer_settlement: 'Ticket transfer settlement',
      modification_downgrade: 'Booking modification',
    } as Record<string, string>,
    cta: 'View my ticket',
    footer:
      'PrimeSeat — refunds are returned to the original payment method and may take a few business days to appear.',
  },
  vn: {
    subject: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded'
        ? 'Hoàn tiền PrimeSeat thành công'
        : 'Hoàn tiền PrimeSeat thất bại',
    title: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded' ? 'Hoàn tiền thành công' : 'Hoàn tiền thất bại',
    intro: (outcome: 'succeeded' | 'failed') =>
      outcome === 'succeeded'
        ? 'Tin tốt — khoản hoàn tiền PrimeSeat của bạn đã được xử lý. Số tiền bên dưới đang được chuyển về phương thức thanh toán ban đầu.'
        : 'PrimeSeat không thể hoàn tất khoản hoàn tiền của bạn. Đội ngũ của chúng tôi đã được thông báo; nếu số tiền không được hoàn lại sớm, vui lòng liên hệ hỗ trợ.',
    labels: {
      amount: 'Số tiền hoàn',
      status: 'Trạng thái',
      reason: 'Lý do',
      reference: 'Mã đơn',
      processedAt: 'Thời gian xử lý',
      note: 'Ghi chú',
    },
    statusText: { succeeded: 'Thành công', failed: 'Thất bại' } as const,
    reasons: {
      user_cancelled: 'Bạn đã hủy',
      admin_cancelled: 'PrimeSeat đã hủy',
      payment_after_expiry: 'Thanh toán đến sau khi đơn hết hạn',
      duplicate_payment: 'Thanh toán trùng',
      transfer_settlement: 'Thanh toán chuyển nhượng vé',
      modification_downgrade: 'Điều chỉnh đơn vé',
    } as Record<string, string>,
    cta: 'Xem vé của tôi',
    footer:
      'PrimeSeat — tiền hoàn được trả về phương thức thanh toán ban đầu và có thể mất vài ngày làm việc để hiển thị.',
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

function reasonLabel(
  copy: (typeof COPY)[SupportedLocale],
  reason: string | null,
): string | null {
  if (!reason) return null;
  return copy.reasons[reason] ?? reason;
}

/**
 * Render the refund-status email for one locale. Pure: no I/O. The worker
 * formats `amount`/`occurredAt` for the recipient's locale before calling,
 * so this template never does money/date math.
 */
export function renderRefundStatus(
  params: RefundStatusParams,
  lang: SupportedLocale,
): RenderedEmail {
  const copy = COPY[lang];
  const rows: DetailRow[] = [
    { label: copy.labels.amount, value: params.amount },
    {
      label: copy.labels.status,
      value: copy.statusText[params.outcome],
    },
  ];
  const reason = reasonLabel(copy, params.reason);
  if (reason) rows.push({ label: copy.labels.reason, value: reason });
  if (params.transactionRef) {
    rows.push({
      label: copy.labels.reference,
      value: params.transactionRef,
    });
  }
  rows.push({ label: copy.labels.processedAt, value: params.occurredAt });
  if (params.failureReason) {
    rows.push({ label: copy.labels.note, value: params.failureReason });
  }

  const html = renderEmailShell({
    lang,
    title: copy.title(params.outcome),
    bodyHtml: `
      <p style="margin:0 0 16px;color:#d4d4d4;font-size:14px;line-height:1.6;">${escapeHtml(copy.intro(params.outcome))}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #2e2e2e;">
        ${renderDetailRows(rows)}
      </table>`,
    ctaUrl: params.ticketUrl ?? undefined,
    ctaLabel: params.ticketUrl ? copy.cta : undefined,
    footerText: copy.footer,
  });

  const text = [
    copy.intro(params.outcome),
    '',
    ...rows.map((row) => `${row.label}: ${row.value}`),
    ...(params.ticketUrl ? ['', `${copy.cta}: ${params.ticketUrl}`] : []),
    '',
    copy.footer,
  ].join('\n');

  return {
    subject: copy.subject(params.outcome),
    html,
    text,
  };
}
