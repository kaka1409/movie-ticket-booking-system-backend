import { Logger, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import type { ConfigService } from '@nestjs/config';
import type { MailService } from 'src/integrations/mail/mail.service';
import type { ContactRepository } from './contact.repository';
import { ContactService } from './contact.service';
import { UpdateContactMessageStatusDto } from './dto/update-contact-message-status.dto';
import { ContactMessageStatus } from 'src/generated/prisma/client';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
// @nestjs/config is ESM-only under jest — inject a fake.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const MESSAGE_ID = 'cm-1';

function contactRow(overrides: Record<string, unknown> = {}) {
  return {
    id: MESSAGE_ID,
    name: 'Visitor',
    email: 'visitor@example.com',
    subject: 'Cannot find my booking',
    message: 'I booked seats but got no confirmation email.',
    status: ContactMessageStatus.NEW,
    userId: null,
    createdAt: new Date('2026-11-29T10:00:00.000Z'),
    updatedAt: new Date('2026-11-29T10:00:00.000Z'),
    ...overrides,
  };
}

interface SentMail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function harness(options: {
  adminEmail?: string;
  mailResult?: { success: true } | { success: false; error: string };
  updateCount?: number;
  row?: Record<string, unknown> | null;
}) {
  const created: Record<string, unknown>[] = [];
  const sentMails: SentMail[] = [];
  const statusWrites: { id: string; status: string }[] = [];
  const listCalls: Record<string, unknown>[] = [];

  const repository = {
    create: (data: Record<string, unknown>) => {
      created.push(data);
      return Promise.resolve(contactRow(data));
    },
    listAdminMessages: (params: Record<string, unknown>) => {
      listCalls.push(params);
      return Promise.resolve([contactRow()]);
    },
    countAdminMessages: () => Promise.resolve(1),
    updateStatus: (id: string, status: string) => {
      statusWrites.push({ id, status });
      return Promise.resolve({ count: options.updateCount ?? 1 });
    },
    findById: () =>
      Promise.resolve(options.row === undefined ? contactRow() : options.row),
  };

  const mail = {
    sendEmail: (input: SentMail): Promise<unknown> => {
      sentMails.push(input);
      return Promise.resolve(options.mailResult ?? { success: true });
    },
  };

  const config = {
    get: (key: string) =>
      key === 'ADMIN_NOTIFY_EMAIL' ? options.adminEmail : undefined,
  };

  const service = new ContactService(
    repository as unknown as ContactRepository,
    mail as unknown as MailService,
    config as unknown as ConfigService,
  );

  return { service, created, sentMails, statusWrites, listCalls };
}

describe('ContactService.submit', () => {
  it('persists the row, then mails the rendered notification to ADMIN_NOTIFY_EMAIL', async () => {
    const { service, created, sentMails } = harness({
      adminEmail: 'ops@primeseat.dev',
    });

    const result = await service.submit({
      name: 'Visitor',
      email: 'visitor@example.com',
      subject: 'Cannot find my booking',
      message: 'I booked seats but got no confirmation email.',
    });

    expect(result).toEqual({
      message: 'Thank you — your message has been received',
    });
    expect(created).toEqual([
      {
        name: 'Visitor',
        email: 'visitor@example.com',
        subject: 'Cannot find my booking',
        message: 'I booked seats but got no confirmation email.',
      },
    ]);

    expect(sentMails).toHaveLength(1);
    const mail = sentMails[0];
    expect(mail.to).toBe('ops@primeseat.dev');
    expect(mail.subject).toBe('Tin nhắn liên hệ PrimeSeat mới');
    expect(mail.html).toContain('visitor@example.com');
    expect(mail.html).toContain('no confirmation email');
    expect(mail.text).toContain('visitor@example.com');
  });

  it('skips the mail entirely when ADMIN_NOTIFY_EMAIL is unset — row still saved', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log');
    const { service, created, sentMails } = harness({ adminEmail: '' });

    const result = await service.submit({
      email: 'visitor@example.com',
      subject: 'Hi',
      message: 'Hello there',
    });

    expect(result.message).toContain('received');
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ name: null });
    expect(sentMails).toHaveLength(0);
    expect(
      logSpy.mock.calls.some(([msg]) =>
        String(msg).includes('ADMIN_NOTIFY_EMAIL unset'),
      ),
    ).toBe(true);
    logSpy.mockRestore();
  });

  it('still succeeds when the provider refuses the send', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn');
    const { service, sentMails } = harness({
      adminEmail: 'ops@primeseat.dev',
      mailResult: { success: false, error: 'provider down' },
    });

    const result = await service.submit({
      email: 'visitor@example.com',
      subject: 'Hi',
      message: 'Hello there',
    });

    expect(result.message).toContain('received');
    expect(sentMails).toHaveLength(1);
    expect(
      warnSpy.mock.calls.some(([msg]) =>
        String(msg).includes('contact notification failed'),
      ),
    ).toBe(true);
    warnSpy.mockRestore();
  });
});

describe('ContactService.listAdminMessages', () => {
  it('returns parsed rows newest-first with pagination meta', async () => {
    const { service, listCalls } = harness({ adminEmail: undefined });

    const result = await service.listAdminMessages({
      status: ContactMessageStatus.NEW,
      page: 2,
      limit: 10,
    });

    expect(listCalls[0]).toMatchObject({
      status: ContactMessageStatus.NEW,
      skip: 10,
      take: 10,
    });
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toMatchObject({
      id: MESSAGE_ID,
      email: 'visitor@example.com',
      status: 'NEW',
    });
    expect(result.pagination).toEqual({
      total: 1,
      totalPages: 1,
      page: 2,
      limit: 10,
      hasNextPage: false,
    });
  });
});

describe('ContactService.updateStatus', () => {
  it('writes the status conditionally and returns the updated row', async () => {
    const { service, statusWrites } = harness({
      row: contactRow({ status: ContactMessageStatus.REPLIED }),
    });

    const result = await service.updateStatus(
      MESSAGE_ID,
      ContactMessageStatus.REPLIED,
    );

    expect(statusWrites).toEqual([
      { id: MESSAGE_ID, status: ContactMessageStatus.REPLIED },
    ]);
    expect(result.status).toBe(ContactMessageStatus.REPLIED);
  });

  it('answers 404 when the conditional write matched nothing', async () => {
    const { service } = harness({ updateCount: 0 });

    await expect(
      service.updateStatus(MESSAGE_ID, ContactMessageStatus.CLOSED),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('UpdateContactMessageStatusDto validation', () => {
  it('rejects a status outside the ContactMessageStatus enum (400 at the pipe)', async () => {
    const dto = Object.assign(new UpdateContactMessageStatusDto(), {
      status: 'BOGUS',
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts every enum member', async () => {
    for (const status of Object.values(ContactMessageStatus)) {
      const dto = Object.assign(new UpdateContactMessageStatusDto(), {
        status,
      });
      await expect(validate(dto)).resolves.toHaveLength(0);
    }
  });
});
