import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { MailMessage } from '../interfaces/mail-message.interface';
import type { MailSendResult } from '../types/mail-send-result.type';
import type { MailTransport } from '../interfaces/mail-transport.interface';

/**
 * Default transport: no provider configured, so nothing leaves the process.
 * Still reports success — dev and test flows (verify email, reset password,
 * booking e-tickets) must work on a clone with no mail account, and the link
 * they need is already in the database/logs. The full body goes to debug
 * only; the recipient and subject are safe at info level.
 */
@Injectable()
export class DisabledMailTransport implements MailTransport {
  private readonly logger = new Logger(DisabledMailTransport.name);

  send(message: MailMessage): Promise<MailSendResult> {
    this.logger.log(
      `email (disabled transport): to=${message.to} subject=${JSON.stringify(message.subject)}`,
    );
    this.logger.debug(
      `email body [${message.idempotencyKey ?? 'no-key'}]:\n${message.text}`,
    );
    return Promise.resolve({
      success: true,
      providerMessageId: `disabled-${randomUUID()}`,
    });
  }
}
