import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MailModule } from './mail.module';
import { MailService } from './mail.service';
import { MAIL_TRANSPORT } from './constants';
import type { MailTransport } from './interfaces/mail-transport.interface';
import type { MailSendResult } from './types/mail-send-result.type';

// ESM-only module: only the type shape matters here.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

type FetchResponseStub = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

type FetchMock = jest.Mock<Promise<FetchResponseStub>, [string, RequestInit]>;

const realFetch = global.fetch;

function configFor(env: Record<string, string>) {
  return { get: (key: string) => env[key] } as unknown as ConfigService;
}

/**
 * MailModule injects the global ConfigService but does not import ConfigModule
 * itself, so the spec supplies it through a throwaway global module.
 */
function configModuleFor(env: Record<string, string>) {
  @Global()
  @Module({
    providers: [{ provide: ConfigService, useValue: configFor(env) }],
    exports: [ConfigService],
  })
  class SpecConfigModule {}
  return SpecConfigModule;
}

async function mailServiceFor(env: Record<string, string>): Promise<{
  mail: MailService;
  transport: MailTransport;
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [configModuleFor(env), MailModule],
  }).compile();

  return {
    mail: moduleRef.get(MailService),
    transport: moduleRef.get(MAIL_TRANSPORT),
  };
}

function mockFetch(
  body: unknown,
  init: { ok?: boolean; status?: number } = {},
): FetchMock {
  const response: FetchResponseStub = {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: () => Promise.resolve(body),
  };
  const mock = jest.fn<Promise<FetchResponseStub>, [string, RequestInit]>(() =>
    Promise.resolve(response),
  );
  global.fetch = mock as unknown as typeof fetch;
  return mock;
}

const input = {
  to: 'user@example.com',
  subject: 'Verify your email',
  html: '<p>hi</p>',
  text: 'hi',
};

afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('MailService provider routing', () => {
  it('routes to the disabled transport by default and still succeeds', async () => {
    const { mail, transport } = await mailServiceFor({});
    expect(transport.constructor.name).toBe('DisabledMailTransport');

    const result = await mail.sendEmail(input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.providerMessageId).toMatch(/^disabled-/);
    }
  });

  it('routes to resend when EMAIL_PROVIDER=resend', async () => {
    mockFetch({ id: 're_123' });
    const { mail, transport } = await mailServiceFor({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'PrimeSeat <tickets@primeseat.test>',
    });
    expect(transport.constructor.name).toBe('ResendMailTransport');

    const result = await mail.sendEmail(input);

    expect(result).toEqual({ success: true, providerMessageId: 're_123' });
  });
});

describe('MailService.sendEmail', () => {
  it('resolves EMAIL_FROM onto the wire message', async () => {
    const fetchMock = mockFetch({ id: 're_abc' });
    const { mail } = await mailServiceFor({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'PrimeSeat <tickets@primeseat.test>',
    });

    await mail.sendEmail(input);

    const body = JSON.parse(
      fetchMock.mock.calls[0][1].body as string,
    ) as Record<string, unknown>;
    expect(body.from).toBe('PrimeSeat <tickets@primeseat.test>');
    expect(body.to).toBe(input.to);
  });

  it('passes the idempotency key through to the provider header', async () => {
    const fetchMock = mockFetch({ id: 're_abc' });
    const { mail } = await mailServiceFor({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
    });

    await mail.sendEmail({ ...input, idempotencyKey: 'email-message-42' });

    const headers = fetchMock.mock.calls[0][1].headers as Record<
      string,
      string
    >;
    expect(headers['Idempotency-Key']).toBe('email-message-42');
    expect(headers.Authorization).toBe('Bearer re_test_key');
  });

  it('turns a provider refusal into a failure result, not a throw', async () => {
    mockFetch({ message: 'domain not verified' }, { ok: false, status: 403 });
    const { mail } = await mailServiceFor({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
    });

    const result: MailSendResult = await mail.sendEmail(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('403');
      expect(result.error).toContain('domain not verified');
    }
  });

  it('turns a transport exception into a failure result', async () => {
    const failing = jest.fn<Promise<FetchResponseStub>, [string, RequestInit]>(
      () => Promise.reject(new Error('ECONNRESET')),
    );
    global.fetch = failing as unknown as typeof fetch;
    const { mail } = await mailServiceFor({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
    });

    const result = await mail.sendEmail(input);

    expect(result.success).toBe(false);
  });
});
