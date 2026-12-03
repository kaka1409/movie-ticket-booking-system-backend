import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MAIL_TRANSPORT } from './constants';
import type { MailTransport } from './interfaces/mail-transport.interface';
import type { SendMailInput } from './interfaces/send-mail-input.interface';
import type { MailSendResult } from './types/mail-send-result.type';

/**
 * Single entry point for outbound email. Resolves `EMAIL_FROM` once per call
 * and delegates to whichever transport EMAIL_PROVIDER selected at boot —
 * callers never know whether the message went to Resend or only to the logs.
 */
@Injectable()
export class MailService {
  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    private readonly configService: ConfigService,
  ) {}

  sendEmail(input: SendMailInput): Promise<MailSendResult> {
    return this.transport.send({
      from: this.configService.get<string>('EMAIL_FROM') ?? '',
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      idempotencyKey: input.idempotencyKey,
    });
  }
}
