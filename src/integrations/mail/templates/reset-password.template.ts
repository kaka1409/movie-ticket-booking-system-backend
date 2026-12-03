import type { SupportedLocale } from 'src/common/utils/locale';
import type { RenderedEmail } from './interfaces/rendered-email.interface';
import type { ResetPasswordParams } from './interfaces/reset-password-params.interface';
import { escapeHtml } from './utils/html.util';
import { renderEmailShell } from './utils/layout.util';

const COPY = {
  en: {
    subject: 'Reset your PrimeSeat password',
    title: 'Reset your password',
    greeting: (name: string) => `Hi ${name},`,
    fallbackName: 'there',
    body: 'We received a request to reset the password for your PrimeSeat account. Use the link below to choose a new one — it expires soon. If you did not request this, you can ignore this email; your password stays unchanged.',
    cta: 'Reset password',
    footer:
      'PrimeSeat — you received this email because a password reset was requested for this address.',
  },
  vn: {
    subject: 'Đặt lại mật khẩu PrimeSeat của bạn',
    title: 'Đặt lại mật khẩu',
    greeting: (name: string) => `Xin chào ${name},`,
    fallbackName: 'bạn',
    body: 'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản PrimeSeat của bạn. Sử dụng liên kết bên dưới để chọn mật khẩu mới — liên kết sẽ sớm hết hạn. Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu của bạn giữ nguyên.',
    cta: 'Đặt lại mật khẩu',
    footer:
      'PrimeSeat — bạn nhận được email này vì có yêu cầu đặt lại mật khẩu cho địa chỉ này.',
  },
} as const;

/** Render the reset-password notice for one locale. Pure: no I/O. */
export function renderResetPassword(
  params: ResetPasswordParams,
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
    ctaUrl: params.resetUrl,
    ctaLabel: copy.cta,
    footerText: copy.footer,
  });

  const text = `${greeting}\n\n${copy.body}\n\n${copy.cta}: ${params.resetUrl}\n\n${copy.footer}`;

  return { subject: copy.subject, html, text };
}
