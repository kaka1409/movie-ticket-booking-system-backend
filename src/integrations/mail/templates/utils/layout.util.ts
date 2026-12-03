import type { SupportedLocale } from 'src/common/utils/locale';
import { escapeHtml } from './html.util';

interface EmailShellInput {
  lang: SupportedLocale;
  /** Plain-text heading, also used as the HTML <title>. */
  title: string;
  /** Pre-escaped HTML body paragraphs/rows. */
  bodyHtml: string;
  /** Optional call-to-action button. */
  ctaUrl?: string;
  ctaLabel?: string;
  /** Footer line (brand + "sent automatically" note), localized by caller. */
  footerText: string;
}

const COPY = {
  en: {
    buttonFallback:
      'If the button does not work, copy this link into your browser:',
  },
  vn: {
    buttonFallback:
      'Nếu nút không hoạt động, hãy sao chép liên kết này vào trình duyệt:',
  },
} as const;

/**
 * Minimal email-safe shell: table layout + inline styles only (no external
 * CSS, no web fonts), 600px column, gold accent matching the brand.
 */
export function renderEmailShell(input: EmailShellInput): string {
  const escape = (value: string) => escapeHtml(value);
  const ctaBlock =
    input.ctaUrl && input.ctaLabel
      ? `
      <tr><td align="center" style="padding:8px 0 24px;">
        <a href="${escape(input.ctaUrl)}" style="display:inline-block;background:#d4af37;color:#0f0f0f;font-weight:bold;font-size:15px;text-decoration:none;padding:12px 28px;border-radius:6px;">${escape(input.ctaLabel)}</a>
      </td></tr>
      <tr><td style="padding:0 32px 24px;font-size:12px;color:#8a8a8a;word-break:break-all;">
        ${COPY[input.lang].buttonFallback}<br/>
        <a href="${escape(input.ctaUrl)}" style="color:#8a8a8a;">${escape(input.ctaUrl)}</a>
      </td></tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="${input.lang}">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escape(input.title)}</title></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f0f;padding:32px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#1c1b1b;border:1px solid #2e2e2e;border-radius:12px;">
        <tr><td style="padding:24px 32px 8px;">
          <span style="color:#d4af37;font-size:18px;font-weight:bold;letter-spacing:1px;">PrimeSeat</span>
        </td></tr>
        <tr><td style="padding:8px 32px 24px;">
          <h1 style="margin:0 0 16px;color:#ffffff;font-size:20px;font-weight:bold;">${escape(input.title)}</h1>
          ${input.bodyHtml}
        </td></tr>
        ${ctaBlock}
        <tr><td style="padding:16px 32px 28px;border-top:1px solid #2e2e2e;font-size:11px;color:#6b6b6b;">
          ${escape(input.footerText)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
