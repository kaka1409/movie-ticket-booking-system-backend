import { ResendMailTransport } from './resend.transport';
import type { MailMessage } from '../interfaces/mail-message.interface';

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

function transport(env: Record<string, string> = {}): ResendMailTransport {
  const values: Record<string, string> = {
    RESEND_API_KEY: 're_test_key',
    RESEND_TIMEOUT_MS: '5000',
    ...env,
  };
  return new ResendMailTransport({
    get: (key: string) => values[key],
  } as never);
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

const message: MailMessage = {
  from: 'PrimeSeat <no-reply@primeseat.local>',
  to: 'user@example.com',
  subject: 'Verify your email',
  html: '<p>hi</p>',
  text: 'hi',
};

afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('ResendMailTransport.send', () => {
  it('posts to the Resend API and returns the provider id', async () => {
    const fetchMock = mockFetch({ id: 're_abc123' });

    const result = await transport().send(message);

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer re_test_key');
    expect(headers['Idempotency-Key']).toBeUndefined();
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      from: message.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    expect(result).toEqual({ success: true, providerMessageId: 're_abc123' });
  });

  it('forwards the idempotency key as a header', async () => {
    const fetchMock = mockFetch({ id: 're_abc123' });

    await transport().send({ ...message, idempotencyKey: 'msg-1' });

    const headers = fetchMock.mock.calls[0][1].headers as Record<
      string,
      string
    >;
    expect(headers['Idempotency-Key']).toBe('msg-1');
  });

  it('succeeds without a provider id when the body has none', async () => {
    mockFetch({ unexpected: true });

    await expect(transport().send(message)).resolves.toEqual({
      success: true,
      providerMessageId: undefined,
    });
  });

  it('reports a non-2xx response as a failure result', async () => {
    mockFetch({ message: 'API key is invalid' }, { ok: false, status: 401 });

    const result = await transport().send(message);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('401');
      expect(result.error).toContain('API key is invalid');
    }
  });

  it('reports an unreachable provider as a failure result', async () => {
    const failing = jest.fn<Promise<FetchResponseStub>, [string, RequestInit]>(
      () =>
        Promise.reject(
          new DOMException('The operation timed out', 'TimeoutError'),
        ),
    );
    global.fetch = failing as unknown as typeof fetch;

    const result = await transport().send(message);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('timed out');
    }
  });

  it('reports a non-JSON error body without throwing', async () => {
    const response: FetchResponseStub = {
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error('not json')),
    };
    global.fetch = jest.fn(() =>
      Promise.resolve(response),
    ) as unknown as typeof fetch;

    const result = await transport().send(message);

    expect(result).toEqual({
      success: false,
      error: 'resend HTTP 500: HTTP 500',
    });
  });
});
