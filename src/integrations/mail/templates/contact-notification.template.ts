import type { SupportedLocale } from 'src/common/utils/locale';
import type { RenderedEmail } from './interfaces/rendered-email.interface';
import type { ContactNotificationParams } from './interfaces/contact-notification-params.interface';
import { escapeHtml } from './utils/html.util';
import { renderEmailShell } from './utils/layout.util';

const COPY = {
  en: {
    subject: 'New PrimeSeat contact message',
    title: 'New contact message',
    intro: 'Someone submitted the contact form. Details below:',
    labels: {
      from: 'From',
      email: 'Email',
      subject: 'Subject',
      message: 'Message',
      submittedAt: 'Submitted',
    },
    footer:
      'PrimeSeat — this is an automated notification for a contact form submission.',
  },
  vn: {
    subject: 'Tin nhắn liên hệ PrimeSeat mới',
    title: 'Tin nhắn liên hệ mới',
    intro: 'Có người vừa gửi biểu mẫu liên hệ. Chi tiết bên dưới:',
    labels: {
      from: 'Người gửi',
      email: 'Email',
      subject: 'Chủ đề',
      message: 'Nội dung',
      submittedAt: 'Thời gian gửi',
    },
    footer:
      'PrimeSeat — đây là thông báo tự động cho một lượt gửi biểu mẫu liên hệ.',
  },
} as const;

/** Deterministic UTC stamp — no host-locale formatting in mail. */
function formatSubmittedAt(date: Date): string {
  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

function fieldRow(label: string, value: string): string {
  return `
      <tr>
        <td style="padding:6px 0;color:#8a8a8a;font-size:12px;width:110px;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:6px 0;color:#d4d4d4;font-size:14px;">${escapeHtml(value)}</td>
      </tr>`;
}

/** Render the admin contact-notification email for one locale. Pure: no I/O. */
export function renderContactNotification(
  params: ContactNotificationParams,
  lang: SupportedLocale,
): RenderedEmail {
  const copy = COPY[lang];
  const labels = copy.labels;

  const rows = [
    params.name ? fieldRow(labels.from, params.name) : '',
    fieldRow(labels.email, params.email),
    fieldRow(labels.subject, params.subject),
    params.submittedAt
      ? fieldRow(labels.submittedAt, formatSubmittedAt(params.submittedAt))
      : '',
  ].join('');

  const html = renderEmailShell({
    lang,
    title: copy.title,
    bodyHtml: `
      <p style="margin:0 0 12px;color:#d4d4d4;font-size:14px;line-height:1.6;">${escapeHtml(copy.intro)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #2e2e2e;border-bottom:1px solid #2e2e2e;margin:0 0 16px;">${rows}</table>
      <p style="margin:0 0 8px;color:#8a8a8a;font-size:12px;">${escapeHtml(labels.message)}</p>
      <div style="margin:0;padding:12px;background:#141414;border:1px solid #2e2e2e;border-radius:8px;color:#d4d4d4;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(params.message)}</div>`,
    footerText: copy.footer,
  });

  const fieldLines = [
    params.name ? `${labels.from}: ${params.name}` : '',
    `${labels.email}: ${params.email}`,
    `${labels.subject}: ${params.subject}`,
    params.submittedAt
      ? `${labels.submittedAt}: ${formatSubmittedAt(params.submittedAt)}`
      : '',
  ].filter((line) => line !== '');

  const text = [
    copy.title,
    '',
    copy.intro,
    '',
    ...fieldLines,
    '',
    `${labels.message}:`,
    params.message,
    '',
    copy.footer,
  ].join('\n');

  return { subject: copy.subject, html, text };
}
