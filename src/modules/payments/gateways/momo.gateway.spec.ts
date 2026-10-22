import { GatewaySignatureError } from '../errors/gateway-signature.error';
import { MoMoGateway } from './momo.gateway';
import { buildMomoRawSignature, signMomo } from '../utils/momo-signature.util';
import {
  resolveMomoFailReason,
  resolveMomoIpnOutcome,
} from '../utils/momo-result-code.util';

// ESM-only module: only the type shape matters here.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const ACCESS_KEY = 'AK-TEST-123';
const SECRET_KEY = 'SK-TEST-456';
const PARTNER_CODE = 'MOMOTEST';
const ORDER_ID = 'PS-ABCD1234';
const REQUEST_ID = 'req-1';
const AMOUNT = 125000;
const RESPONSE_TIME = 1761100000000;
const PAY_URL = 'https://test-payment.momo.vn/v2/gateway/pay?t=xyz';
const ORDER_INFO = 'PrimeSeat booking PS-ABCD1234';
const IPN_URL = 'https://api.example.com/api/v1/payments/ipn/momo';
const REDIRECT_URL = 'https://app.example.com/booking/payment/p-1';
/** Golden digests, computed by hand from MoMo's documented raw strings. */
const CREATE_SIGNATURE =
  'f84b2f5c1c196a607afc5160ebcaff690dbf58819a20ec39b8b0339e9d414ce7';
const CREATE_RESPONSE_SIGNATURE =
  'f395a5dcac25904dc140266f2b6c75d4bcf739a8bbbf487aa77d561b4ad4112f';
const IPN_SIGNATURE =
  '8fd41409780789327b2ea23998b096279803a6da321b8551ad340f138cf28e7f';

type FetchResponseStub = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

type FetchMock = jest.Mock<Promise<FetchResponseStub>, [string, RequestInit]>;

const realFetch = global.fetch;

function gateway(overrides: Record<string, string> = {}): MoMoGateway {
  const env: Record<string, string> = {
    MOMO_API_BASE_URL: 'https://test-payment.momo.vn',
    MOMO_PARTNER_CODE: PARTNER_CODE,
    MOMO_ACCESS_KEY: ACCESS_KEY,
    MOMO_SECRET_KEY: SECRET_KEY,
    MOMO_PARTNER_NAME: 'PrimeSeat',
    MOMO_STORE_ID: 'PrimeSeatStore',
    MOMO_REQUEST_TYPE: 'captureWallet',
    MOMO_HTTP_TIMEOUT_MS: '5000',
    ...overrides,
  };
  return new MoMoGateway({ get: (key: string) => env[key] } as never);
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

function sentBody(mock: FetchMock): Record<string, unknown> {
  const body = mock.mock.calls[0][1].body;
  if (typeof body !== 'string') {
    throw new Error('request body was not a JSON string');
  }
  const parsed: unknown = JSON.parse(body);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('request body was not a JSON object');
  }
  return parsed as Record<string, unknown>;
}

const createInput = () => ({
  orderId: ORDER_ID,
  requestId: REQUEST_ID,
  amount: AMOUNT,
  description: ORDER_INFO,
  expiresAt: new Date('2026-10-22T10:10:00Z'),
  redirectUrl: REDIRECT_URL,
  ipnUrl: IPN_URL,
});

function createResponse(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    partnerCode: PARTNER_CODE,
    orderId: ORDER_ID,
    requestId: REQUEST_ID,
    amount: AMOUNT,
    responseTime: RESPONSE_TIME,
    message: 'Success',
    resultCode: 0,
    payUrl: PAY_URL,
    qrCodeUrl: 'https://test-payment.momo.vn/gw_payment/s/zoVKZd',
    deeplink: 'momo://?action=payWithAppToken&orderId=PS-ABCD1234',
    signature: CREATE_RESPONSE_SIGNATURE,
    ...overrides,
  };
}

function ipnPayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    partnerCode: PARTNER_CODE,
    orderId: ORDER_ID,
    requestId: REQUEST_ID,
    amount: AMOUNT,
    transId: 2400000001,
    resultCode: 0,
    message: 'Success',
    orderInfo: ORDER_INFO,
    orderType: 'wallet',
    payType: 'qr',
    extraData: '',
    responseTime: RESPONSE_TIME,
    signature: IPN_SIGNATURE,
    ...overrides,
  };
}

/** An IPN for any result code, signed with the right template. */
function signedIpn(resultCode: number): Record<string, unknown> {
  const fields = {
    partnerCode: PARTNER_CODE,
    orderId: ORDER_ID,
    requestId: REQUEST_ID,
    amount: AMOUNT,
    transId: '2400000001',
    resultCode,
    message: 'Result',
    orderInfo: ORDER_INFO,
    orderType: 'wallet',
    payType: 'qr',
    extraData: '',
    responseTime: RESPONSE_TIME,
  };
  const raw = buildMomoRawSignature('ipn', {
    accessKey: ACCESS_KEY,
    ...fields,
  });
  return { ...fields, signature: signMomo(raw, SECRET_KEY) };
}

afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('MoMoGateway.createPayment', () => {
  it('posts to the create endpoint with the documented signature', async () => {
    const fetchMock = mockFetch(createResponse());

    const handle = await gateway().createPayment(createInput());

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://test-payment.momo.vn/v2/gateway/api/create',
    );
    const body = sentBody(fetchMock);
    expect(body.signature).toBe(CREATE_SIGNATURE);
    expect(body.requestType).toBe('captureWallet');
    expect(body.autoCapture).toBe(true);
    expect(body.extraData).toBe('');

    expect(handle).toEqual({
      kind: 'qr',
      qrPayload: 'https://test-payment.momo.vn/gw_payment/s/zoVKZd',
      deeplink: 'momo://?action=payWithAppToken&orderId=PS-ABCD1234',
      payUrl: PAY_URL,
      expiresAt: createInput().expiresAt,
    });
  });

  it('refuses an unsigned create response', async () => {
    mockFetch(createResponse({ signature: '' }));

    await expect(gateway().createPayment(createInput())).rejects.toThrow(
      GatewaySignatureError,
    );
  });

  it('refuses a create response whose payUrl was swapped', async () => {
    // Signed over the real URL, delivered with another one.
    mockFetch(createResponse({ payUrl: 'https://evil.example.com/pay' }));

    await expect(gateway().createPayment(createInput())).rejects.toThrow(
      GatewaySignatureError,
    );
  });

  it('reports a provider refusal instead of returning a dead handle', async () => {
    mockFetch(
      createResponse({ resultCode: 1006, message: 'Too many attempts' }),
    );

    await expect(gateway().createPayment(createInput())).rejects.toThrow(
      'code=1006',
    );
  });

  it('rejects an amount outside the range MoMo accepts, before any call', async () => {
    const fetchMock = mockFetch(createResponse());

    await expect(
      gateway().createPayment({ ...createInput(), amount: 500 }),
    ).rejects.toThrow('1000');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to payUrl when MoMo returns no qrCodeUrl', async () => {
    mockFetch(createResponse({ qrCodeUrl: undefined }));

    const handle = await gateway().createPayment(createInput());

    expect(handle.kind).toBe('qr');
    if (handle.kind !== 'qr') return;
    expect(handle.qrPayload).toBe(PAY_URL);
  });
});

describe('MoMoGateway.verifyIpn', () => {
  it('verifies a real-shaped payload and reports success', () => {
    const ipn = gateway().verifyIpn(ipnPayload());

    expect(ipn).toMatchObject({
      orderId: ORDER_ID,
      providerTransactionId: '2400000001',
      amount: AMOUNT,
      outcome: 'success',
      failReason: null,
    });
    expect(ipn.occurredAt).toEqual(new Date(RESPONSE_TIME));
  });

  it('rejects a payload whose amount was tampered with', () => {
    expect(() => gateway().verifyIpn(ipnPayload({ amount: 1 }))).toThrow(
      GatewaySignatureError,
    );
  });

  it('rejects a payload for another partner, even when signed', () => {
    const fields = {
      partnerCode: 'OTHERPARTNER',
      orderId: ORDER_ID,
      requestId: REQUEST_ID,
      amount: AMOUNT,
      transId: '2400000001',
      resultCode: 0,
      message: 'Success',
      orderInfo: ORDER_INFO,
      orderType: 'wallet',
      payType: 'qr',
      extraData: '',
      responseTime: RESPONSE_TIME,
    };
    const raw = buildMomoRawSignature('ipn', {
      accessKey: ACCESS_KEY,
      ...fields,
    });

    expect(() =>
      gateway().verifyIpn({ ...fields, signature: signMomo(raw, SECRET_KEY) }),
    ).toThrow('another partner');
  });

  it('maps a cancellation to user_cancelled', () => {
    const ipn = gateway().verifyIpn(signedIpn(1003));

    expect(ipn.outcome).toBe('failure');
    expect(ipn.failReason).toBe('user_cancelled');
  });

  it('treats an authorised-but-not-captured result as pending', () => {
    const ipn = gateway().verifyIpn(signedIpn(9000));

    expect(ipn.outcome).toBe('pending');
    expect(ipn.failReason).toBeNull();
  });

  it('never invents a decline for a code it does not know', () => {
    const subject = gateway();
    jest
      .spyOn(
        (subject as unknown as { logger: { error: () => void } }).logger,
        'error',
      )
      .mockImplementation(() => undefined);

    const ipn = subject.verifyIpn(signedIpn(9999));

    expect(ipn.outcome).toBe('pending');
  });

  it('rejects malformed payloads before reading anything', () => {
    expect(() => gateway().verifyIpn({})).toThrow(GatewaySignatureError);
    expect(() => gateway().verifyIpn(null)).toThrow(GatewaySignatureError);
    expect(() => gateway().verifyIpn('nope')).toThrow(GatewaySignatureError);
  });
});

describe('MoMoGateway.queryStatus', () => {
  it('reports a captured charge', async () => {
    mockFetch({
      partnerCode: PARTNER_CODE,
      orderId: ORDER_ID,
      requestId: ORDER_ID,
      amount: AMOUNT,
      transId: 2400000001,
      resultCode: 0,
      message: 'Success',
    });

    const status = await gateway().queryStatus(ORDER_ID);

    expect(status).toEqual({
      orderId: ORDER_ID,
      providerTransactionId: '2400000001',
      amount: AMOUNT,
      succeeded: true,
      failReason: null,
    });
  });

  it('reports a known refusal', async () => {
    mockFetch({ resultCode: 1001, message: 'Insufficient funds' });

    const status = await gateway().queryStatus(ORDER_ID);

    expect(status).toMatchObject({
      succeeded: false,
      failReason: 'insufficient_funds',
    });
  });

  it('answers null while the outcome is still open', async () => {
    mockFetch({ resultCode: 9000, message: 'Authorised' });

    await expect(gateway().queryStatus(ORDER_ID)).resolves.toBeNull();
  });

  it('answers null when the provider is unreachable', async () => {
    const failing = jest.fn<Promise<FetchResponseStub>, [string, RequestInit]>(
      () => Promise.reject(new Error('ECONNREFUSED')),
    );
    global.fetch = failing as unknown as typeof fetch;

    await expect(gateway().queryStatus(ORDER_ID)).resolves.toBeNull();
  });
});

describe('MoMoGateway.refund', () => {
  it('reports the provider refund reference', async () => {
    const fetchMock = mockFetch({
      partnerCode: PARTNER_CODE,
      orderId: ORDER_ID,
      requestId: 'RF-1',
      amount: AMOUNT,
      transId: 2400000099,
      resultCode: 0,
      message: 'Success',
    });

    const result = await gateway().refund({
      orderId: ORDER_ID,
      providerTransactionId: '2400000001',
      requestId: 'RF-1',
      amount: AMOUNT,
      description: 'Ticket cancelled',
    });

    expect(sentBody(fetchMock).transId).toBe('2400000001');
    expect(result).toEqual({
      succeeded: true,
      providerRefundId: '2400000099',
      failureReason: null,
    });
  });

  it('reports a business refusal as a value, not an exception', async () => {
    mockFetch({ resultCode: 1006, message: 'Refund window closed' });

    await expect(
      gateway().refund({
        orderId: ORDER_ID,
        providerTransactionId: '2400000001',
        requestId: 'RF-1',
        amount: AMOUNT,
        description: 'Ticket cancelled',
      }),
    ).resolves.toEqual({
      succeeded: false,
      providerRefundId: null,
      failureReason: 'Refund window closed',
    });
  });
});

describe('MoMo result-code mapping', () => {
  it('maps only documented codes onto the stored enum', () => {
    expect(resolveMomoFailReason(1001)).toBe('insufficient_funds');
    expect(resolveMomoFailReason(1003)).toBe('user_cancelled');
    expect(resolveMomoFailReason(1004)).toBe('expired_card');
    expect(resolveMomoFailReason(1234)).toBe('gateway_error');
  });

  it('separates success, refusal and undecided states', () => {
    expect(resolveMomoIpnOutcome(0)).toBe('success');
    expect(resolveMomoIpnOutcome(1000)).toBe('pending');
    expect(resolveMomoIpnOutcome(9000)).toBe('pending');
    expect(resolveMomoIpnOutcome(1003)).toBe('failure');
    expect(resolveMomoIpnOutcome(4321)).toBe('pending');
  });
});

describe('MoMoGateway configuration', () => {
  it('is not configured without credentials', () => {
    expect(gateway().isConfigured).toBe(true);
    expect(gateway({ MOMO_SECRET_KEY: '' }).isConfigured).toBe(false);
    expect(gateway({ MOMO_PARTNER_CODE: '' }).isConfigured).toBe(false);
  });
});
