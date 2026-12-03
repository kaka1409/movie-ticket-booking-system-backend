import type { SupportedLocale } from 'src/common/utils/locale';
import type { RenderedEmail } from './interfaces/rendered-email.interface';
import type { VerifyEmailParams } from './interfaces/verify-email-params.interface';
import { escapeHtml } from './utils/html.util';
import { renderEmailShell } from './utils/layout.util';

const COPY = {
  en: {
    subject: 'Verify your PrimeSeat email',
    title: 'Verify your email',
    greeting: (name: string) => `Hi ${name},`,
    fallbackName: 'there',
    body: 'Confirm this email address to finish setting up your PrimeSeat account. The link expires soon — if you did not create an account, you can ignore this email.',
    cta: 'Verify email',
    footer:
      'PrimeSeat — you received this email because an account was created with this address.',
  },
  vn: {
    subject: 'Xác minh email PrimeSeat của bạn',
    title: 'Xác minh email',
    greeting: (name: string) => `Xin chào ${name},`,
    fallbackName: 'bạn',
    body: 'Xác nhận địa chỉ email này để hoàn tất tạo tài khoản PrimeSeat. Liên kết sẽ sớm hết hạn — nếu bạn không tạo tài khoản, hãy bỏ qua email này.',
    cta: 'Xác minh email',
    footer:
      'PrimeSeat — bạn nhận được email này vì một tài khoản đã được tạo với địa chỉ này.',
  },
} as const;

/** Render the verify-email notice for one locale. Pure: no I/O. */
export function renderVerifyEmail(
  params: VerifyEmailParams,
  lang: SupportedLocale,
): RenderedEmail {
  const copy = COPY[lang];
  const name = params.name ?? copy.fallbackName;
  const greeting = copy.greeting(name);

  const html = renderEmailShell({
    lang,
    title: copy.title,
    bodyHtml: `
      <p style="margin:0 0 12px;color:#d4d4d4;font-size:14px;line-height:1.6;">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 8px;color:#d4d4d4;font-size:14px;line-height:1.6;">${escapeHtml(copy.body)}</p>`,
    ctaUrl: params.verificationUrl,
    ctaLabel: copy.cta,
    footerText: copy.footer,
  });

  const text = `${greeting}\n\n${copy.body}\n\n${copy.cta}: ${params.verificationUrl}\n\n${copy.footer}`;

  return { subject: copy.subject, html, text };
}
