import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ContactMessage } from 'src/generated/prisma/client';
import type { ContactMessageStatus } from 'src/generated/prisma/client';
import type { SupportedLocale } from 'src/common/utils/locale';
import { MailService } from 'src/integrations/mail/mail.service';
import { renderContactNotification } from 'src/integrations/mail/templates/contact-notification.template';
import { ContactRepository } from './contact.repository';
import { CreateContactMessageDto } from './dto/create-contact-message.dto';
import { AdminContactMessagesQueryDto } from './dto/admin-contact-messages-query.dto';
import { ContactMessageResponseSchema } from './schemas/contact-message.response.schema';

/**
 * Admin notices render in Vietnamese — same VN-first choice as auth mail;
 * the submitter's own locale is unknown to a public endpoint.
 */
const CONTACT_MAIL_LOCALE: SupportedLocale = 'vn';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly contactRepository: ContactRepository,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * One-way submit: the row is the durable record. The admin notification is
   * best-effort AFTER the insert — an unset ADMIN_NOTIFY_EMAIL or a refused
   * send only logs; the visitor always gets the same 201.
   */
  async submit(dto: CreateContactMessageDto) {
    const created = await this.contactRepository.create({
      name: dto.name ?? null,
      email: dto.email,
      subject: dto.subject,
      message: dto.message,
    });

    await this.notifyAdmins(created);

    this.logger.log(`contact message received: id=${created.id}`);
    return { message: 'Thank you — your message has been received' };
  }

  // ─── Admin management ─────────────────────────────────────────

  async listAdminMessages(query: AdminContactMessagesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const params = { status: query.status };

    const [messages, total] = await Promise.all([
      this.contactRepository.listAdminMessages({
        ...params,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.contactRepository.countAdminMessages(params),
    ]);

    return {
      messages: messages.map((row) => ContactMessageResponseSchema.parse(row)),
      pagination: {
        total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
        hasNextPage: page < Math.ceil(total / limit),
      },
    };
  }

  /**
   * Triage move. `updateMany` decides existence — `count === 0` means the id
   * matched nothing, so re-read is unnecessary and a 404 goes out.
   */
  async updateStatus(id: string, status: ContactMessageStatus) {
    const result = await this.contactRepository.updateStatus(id, status);
    if (result.count === 0) {
      throw new NotFoundException('Contact message not found');
    }

    const row = await this.contactRepository.findById(id);
    if (!row) {
      throw new NotFoundException('Contact message not found');
    }
    return ContactMessageResponseSchema.parse(row);
  }

  // ─── Internals ────────────────────────────────────────────────

  private async notifyAdmins(message: ContactMessage) {
    const to = this.configService.get<string>('ADMIN_NOTIFY_EMAIL')?.trim();
    if (!to) {
      this.logger.log(
        `contact notification skipped: ADMIN_NOTIFY_EMAIL unset (message=${message.id})`,
      );
      return;
    }

    const rendered = renderContactNotification(
      {
        name: message.name,
        email: message.email,
        subject: message.subject,
        message: message.message,
        submittedAt: message.createdAt,
      },
      CONTACT_MAIL_LOCALE,
    );

    const result = await this.mailService.sendEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (!result.success) {
      this.logger.warn(
        `contact notification failed: message=${message.id} error=${result.error}`,
      );
    }
  }
}
