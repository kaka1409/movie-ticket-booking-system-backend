import {
  buildMomoRawSignature,
  MOMO_SIGNATURE_FIELDS,
  signMomo,
  verifyMomoSignature,
} from './momo-signature.util';

/**
 * Golden vectors: the raw string and the digest are written out by hand from
 * MoMo's documented templates, so a re-ordering (or a "helpful" generic sort)
 * inside the builder fails the test instead of silently breaking every call.
 */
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

describe('MOMO_SIGNATURE_FIELDS', () => {
  it('encodes one template per endpoint, in MoMo order', () => {
    expect(MOMO_SIGNATURE_FIELDS.create).toEqual([
      'accessKey',
      'amount',
      'extraData',
      'ipnUrl',
      'orderId',
      'orderInfo',
      'partnerCode',
      'redirectUrl',
      'requestId',
      'requestType',
    ]);
    expect(MOMO_SIGNATURE_FIELDS.ipn).toEqual([
      'accessKey',
      'amount',
      'extraData',
      'message',
      'orderId',
      'orderInfo',
      'orderType',
      'partnerCode',
      'payType',
      'requestId',
      'responseTime',
      'resultCode',
      'transId',
    ]);
    expect(MOMO_SIGNATURE_FIELDS.query).toEqual([
      'accessKey',
      'orderId',
      'partnerCode',
      'requestId',
    ]);
  });
});

describe('buildMomoRawSignature', () => {
  it('signs create exactly as MoMo documents it', () => {
    const raw = buildMomoRawSignature('create', {
      accessKey: ACCESS_KEY,
      amount: AMOUNT,
      extraData: '',
      ipnUrl: IPN_URL,
      orderId: ORDER_ID,
      orderInfo: ORDER_INFO,
      partnerCode: PARTNER_CODE,
      redirectUrl: REDIRECT_URL,
      requestId: REQUEST_ID,
      requestType: 'captureWallet',
    });

    expect(raw).toBe(
      `accessKey=${ACCESS_KEY}&amount=${AMOUNT}&extraData=&ipnUrl=${IPN_URL}` +
        `&orderId=${ORDER_ID}&orderInfo=${ORDER_INFO}&partnerCode=${PARTNER_CODE}` +
        `&redirectUrl=${REDIRECT_URL}&requestId=${REQUEST_ID}&requestType=captureWallet`,
    );
    expect(signMomo(raw, SECRET_KEY)).toBe(
      'f84b2f5c1c196a607afc5160ebcaff690dbf58819a20ec39b8b0339e9d414ce7',
    );
  });

  it('signs an IPN, keeping the empty extraData segment', () => {
    const raw = buildMomoRawSignature('ipn', {
      accessKey: ACCESS_KEY,
      amount: AMOUNT,
      extraData: '',
      message: 'Success',
      orderId: ORDER_ID,
      orderInfo: ORDER_INFO,
      orderType: 'wallet',
      partnerCode: PARTNER_CODE,
      payType: 'qr',
      requestId: REQUEST_ID,
      responseTime: RESPONSE_TIME,
      resultCode: 0,
      transId: '2400000001',
    });

    expect(raw).toContain('&extraData=&message=Success');
    expect(signMomo(raw, SECRET_KEY)).toBe(
      '8fd41409780789327b2ea23998b096279803a6da321b8551ad340f138cf28e7f',
    );
  });

  it('signs the create response so a swapped payUrl cannot pass', () => {
    const raw = buildMomoRawSignature('createResponse', {
      accessKey: ACCESS_KEY,
      amount: AMOUNT,
      message: 'Success',
      orderId: ORDER_ID,
      partnerCode: PARTNER_CODE,
      payUrl: PAY_URL,
      requestId: REQUEST_ID,
      responseTime: RESPONSE_TIME,
      resultCode: 0,
    });

    expect(signMomo(raw, SECRET_KEY)).toBe(
      'f395a5dcac25904dc140266f2b6c75d4bcf739a8bbbf487aa77d561b4ad4112f',
    );
  });

  it('signs query and refund with their own field sets', () => {
    const queryRaw = buildMomoRawSignature('query', {
      accessKey: ACCESS_KEY,
      orderId: ORDER_ID,
      partnerCode: PARTNER_CODE,
      requestId: ORDER_ID,
    });
    expect(signMomo(queryRaw, SECRET_KEY)).toBe(
      '4472922eb20eb9143bbb4fdba482f6b8fc42121c35d79f802101afc1ac3395bc',
    );

    const refundRaw = buildMomoRawSignature('refund', {
      accessKey: ACCESS_KEY,
      amount: AMOUNT,
      description: 'Ticket cancelled',
      orderId: ORDER_ID,
      partnerCode: PARTNER_CODE,
      requestId: 'RF-1',
      transId: '2400000001',
    });
    expect(signMomo(refundRaw, SECRET_KEY)).toBe(
      '6359211c05f774133e76f585373a4277f6cb1f35739c23fa84f43a42709ef1ef',
    );
  });

  it('refuses to build a string from a missing field', () => {
    expect(() =>
      buildMomoRawSignature('query', {
        accessKey: ACCESS_KEY,
        orderId: ORDER_ID,
        partnerCode: PARTNER_CODE,
      }),
    ).toThrow('requestId');
  });
});

describe('verifyMomoSignature', () => {
  const raw = buildMomoRawSignature('query', {
    accessKey: ACCESS_KEY,
    orderId: ORDER_ID,
    partnerCode: PARTNER_CODE,
    requestId: ORDER_ID,
  });

  it('accepts the matching digest only', () => {
    expect(
      verifyMomoSignature(raw, signMomo(raw, SECRET_KEY), SECRET_KEY),
    ).toBe(true);
    expect(
      verifyMomoSignature(raw, signMomo(raw, 'other-secret'), SECRET_KEY),
    ).toBe(false);
  });

  it('never verifies a truncated or non-hex value', () => {
    const valid = signMomo(raw, SECRET_KEY);

    expect(verifyMomoSignature(raw, valid.slice(0, 32), SECRET_KEY)).toBe(
      false,
    );
    expect(verifyMomoSignature(raw, '', SECRET_KEY)).toBe(false);
    expect(verifyMomoSignature(raw, 'z'.repeat(64), SECRET_KEY)).toBe(false);
  });
});
