import type { MailMessage } from './mail-message.interface';
import type { MailSendResult } from '../types/mail-send-result.type';

/**
 * Outbound mail port. Implementations (`disabled`, `resend`, a future smtp)
 * are selected once at boot by EMAIL_PROVIDER and injected via MAIL_TRANSPORT.
 */
export interface MailTransport {
  send(message: MailMessage): Promise<MailSendResult>;
}
