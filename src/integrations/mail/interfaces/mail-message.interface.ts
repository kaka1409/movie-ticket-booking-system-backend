/**
 * One fully rendered outbound email. `from` is resolved by MailService from
 * EMAIL_FROM so transports stay provider-agnostic.
 */
export interface MailMessage {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  /**
   * Provider-side dedupe key (Resend forwards it as `Idempotency-Key`).
   * The booking-eticket outbox row supplies one so a worker retry cannot
   * deliver the same e-ticket twice.
   */
  idempotencyKey?: string;
}
