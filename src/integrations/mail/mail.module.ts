import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MAIL_TRANSPORT } from './constants';
import { MailService } from './mail.service';
import { DisabledMailTransport } from './transports/disabled.transport';
import { ResendMailTransport } from './transports/resend.transport';
import type { MailTransport } from './interfaces/mail-transport.interface';

/**
 * Transactional email wiring, global like PrismaModule so any module (auth,
 * bookings worker) can inject MailService without importing this module.
 *
 * `EMAIL_PROVIDER=disabled` (the default) logs the rendered mail and still
 * reports success, so a fresh clone boots and dev flows work with no account.
 * `EMAIL_PROVIDER=resend` needs RESEND_API_KEY — env validation fails fast
 * when it is missing.
 *
 * TODO: an smtp transport (nodemailer) is a documented future provider —
 * add it here behind the same MailTransport port when self-hosting is needed.
 */
@Global()
@Module({
  providers: [
    {
      provide: MAIL_TRANSPORT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): MailTransport =>
        config.get<string>('EMAIL_PROVIDER') === 'resend'
          ? new ResendMailTransport(config)
          : new DisabledMailTransport(),
    },
    MailService,
  ],
  exports: [MAIL_TRANSPORT, MailService],
})
export class MailModule {}
