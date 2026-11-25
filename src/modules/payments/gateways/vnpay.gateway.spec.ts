import { GatewaySignatureError } from '../errors/gateway-signature.error';
import { VnpayGateway } from './vnpay.gateway';
import { buildVnpaySignData, signVnpay } from '../utils/vnpay-signature.util';

// ESM-only module: only the type shape matters here.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const TMN_CODE = 'DEMOV210';
const HASH_SECRET = 'TESTSECRET123';
const API_BASE = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
const ORDER_ID = 'PS-ABCD1234';
/** `PS-ABCD1234` hex-encoded — what VNPay echoes back as `vnp_TxnRef`. */
const TXN_REF = '50532D4142434431323334';
const AMOUNT = 125_000;
const AMOUNT_X100 = '12500000';
const ORDER_INFO = 'PrimeSeat booking PS-ABCD1234';
const IPN_URL = 'https://api.example.com/api/v1/payments/ipn/vnpay';
const REDIRECT_URL = 'https://app.example.com/booking/payment/p-1';

function gateway(overrides: Record<string, string> = {}): VnpayGateway {
  const env: Record<string, string> = {
    VNPAY_API_BASE_URL: API_BASE,
    VNPAY_TMN_CODE: TMN_CODE,
    VNPAY_HASH_SECRET: HASH_SECRET,
    VNPAY_HTTP_TIMEOUT_MS: '5000',
    ...overrides,
  };
  return new VnpayGateway({ get: (key: string) => env[key] } as never);
}

const createInput = () => ({
  orderId: ORDER_ID,
  requestId: 'req-1',
  amount: AMOUNT,
  description: ORDER_INFO,
  expiresAt: new Date('2026-10-22T10:10:00Z'),
  redirectUrl: REDIRECT_URL,
  ipnUrl: IPN_URL,
});

/** Parse the pay URL's query string back into a param record. */
function payUrlParams(payUrl: string): Record<string, string> {
  const query = payUrl.slice(payUrl.indexOf('?') + 1);
  const params: Record<string, string> = {};
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    params[decodeURIComponent(pair.slice(0, eq).replace(/\+/g, ' '))] =
      decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
  }
  return params;
}

/** A signed IPN payload, the shape VNPay's GET query string decodes to. */
function ipnPayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    vnp_TmnCode: TMN_CODE,
    vnp_Amount: AMOUNT_X100,
    vnp_BankCode: 'NCB',
    vnp_BankTranNo: '123456789',
    vnp_CardType: 'ATM',
    vnp_OrderInfo: ORDER_INFO,
    vnp_PayDate: '20261022101530',
    vnp_ResponseCode: '00',
    vnp_TransactionNo: '14000001',
    vnp_TransactionStatus: '00',
    vnp_TransactionType: '01',
    vnp_TxnRef: TXN_REF,
    vnp_SecureHashType: 'HMACSHA512',
    ...overrides,
  };
  payload.vnp_SecureHash = signVnpay(buildVnpaySignData(payload), HASH_SECRET);
  return payload;
}

describe('VnpayGateway', () => {
  describe('isConfigured', () => {
    it('is true only when both credentials exist', () => {
      expect(gateway().isConfigured).toBe(true);
      expect(gateway({ VNPAY_HASH_SECRET: '' }).isConfigured).toBe(false);
      expect(gateway({ VNPAY_TMN_CODE: '' }).isConfigured).toBe(false);
    });
  });

  describe('createPayment', () => {
    it('returns a redirect payment pointing at the configured pay URL', async () => {
      const input = createInput();
      const payment = await gateway().createPayment(input);

      expect(payment.kind).toBe('redirect');
      if (payment.kind !== 'redirect') return;
      expect(payment.expiresAt).toBe(input.expiresAt);
      expect(payment.payUrl.startsWith(`${API_BASE}?`)).toBe(true);
    });

    it('sends the documented pay parameters, hex-encoded TxnRef included', async () => {
      const payment = await gateway().createPayment(createInput());
      if (payment.kind !== 'redirect') throw new Error('expected redirect');
      const params = payUrlParams(payment.payUrl);

      expect(params.vnp_Version).toBe('2.1.0');
      expect(params.vnp_Command).toBe('pay');
      expect(params.vnp_TmnCode).toBe(TMN_CODE);
      expect(params.vnp_Amount).toBe(AMOUNT_X100);
      expect(params.vnp_CurrCode).toBe('VND');
      expect(params.vnp_TxnRef).toBe(TXN_REF);
      expect(params.vnp_OrderInfo).toBe(ORDER_INFO);
      expect(params.vnp_ReturnUrl).toBe(REDIRECT_URL);
      expect(params.vnp_IpnUrl).toBe(IPN_URL);
      expect(params.vnp_Locale).toBe('vn');
      expect(params.vnp_SecureHashType).toBe('HMACSHA512');
      expect(params.vnp_CreateDate).toMatch(/^\d{14}$/);
      expect(params.vnp_ExpireDate).toMatch(/^\d{14}$/);
      expect(params.vnp_SecureHash).toMatch(/^[0-9a-f]{128}$/);
    });

    it('signs the exact parameter set VNPay will recompute', async () => {
      const payment = await gateway().createPayment(createInput());
      if (payment.kind !== 'redirect') throw new Error('expected redirect');
      const params = payUrlParams(payment.payUrl);

      const { vnp_SecureHash, ...signed } = params;
      const expected = signVnpay(buildVnpaySignData(signed), HASH_SECRET);
      expect(vnp_SecureHash).toBe(expected);
    });

    it('rejects a non-positive amount', async () => {
      await expect(
        gateway().createPayment({ ...createInput(), amount: 0 }),
      ).rejects.toThrow(/positive VND/);
    });
  });

  describe('verifyIpn', () => {
    it('accepts a signed success IPN and maps it to our order id', () => {
      const ipn = gateway().verifyIpn(ipnPayload());

      expect(ipn.orderId).toBe(ORDER_ID);
      expect(ipn.providerTransactionId).toBe('14000001');
      expect(ipn.amount).toBe(AMOUNT);
      expect(ipn.outcome).toBe('success');
      expect(ipn.failReason).toBeNull();
      // 20261022101530 GMT+7 -> 03:15:30 UTC.
      expect(ipn.occurredAt?.toISOString()).toBe('2026-10-22T03:15:30.000Z');
      expect(ipn.raw.vnp_TxnRef).toBe(TXN_REF);
    });

    it('maps a documented refusal to failure with a fail reason', () => {
      const cancelled = gateway().verifyIpn(
        ipnPayload({ vnp_ResponseCode: '24', vnp_TransactionStatus: '02' }),
      );
      expect(cancelled.outcome).toBe('failure');
      expect(cancelled.failReason).toBe('user_cancelled');

      const poor = gateway().verifyIpn(
        ipnPayload({ vnp_ResponseCode: '51', vnp_TransactionStatus: '02' }),
      );
      expect(poor.outcome).toBe('failure');
      expect(poor.failReason).toBe('insufficient_funds');
    });

    it('keeps the fraud-review code pending — money may still settle', () => {
      const ipn = gateway().verifyIpn(
        ipnPayload({ vnp_ResponseCode: '07', vnp_TransactionStatus: '00' }),
      );
      expect(ipn.outcome).toBe('pending');
      expect(ipn.failReason).toBeNull();
    });

    it('keeps unknown codes pending instead of recording a decline', () => {
      const ipn = gateway().verifyIpn(
        ipnPayload({ vnp_ResponseCode: '42', vnp_TransactionStatus: '00' }),
      );
      expect(ipn.outcome).toBe('pending');
    });

    it('rejects a payload whose signature does not verify', () => {
      const payload = ipnPayload();
      payload.vnp_Amount = '1'; // tampered after signing
      expect(() => gateway().verifyIpn(payload)).toThrow(GatewaySignatureError);
    });

    it('rejects a well-signed payload for another merchant', () => {
      // Signed correctly with OUR secret, but naming a different TmnCode.
      const payload = ipnPayload({ vnp_TmnCode: 'SOMEONEELSE' });
      expect(() => gateway().verifyIpn(payload)).toThrow(/another merchant/);
    });

    it('rejects malformed payloads before trusting any field', () => {
      expect(() => gateway().verifyIpn('not-an-object')).toThrow(
        GatewaySignatureError,
      );
      expect(() => gateway().verifyIpn({})).toThrow(GatewaySignatureError);
      expect(() =>
        gateway().verifyIpn(ipnPayload({ vnp_SecureHashType: 'SHA256' })),
      ).toThrow(GatewaySignatureError);
    });

    it('rejects when a signed param arrives as an array', () => {
      const payload = ipnPayload();
      // Signature was computed with vnp_Amount as a string; an array value is
      // excluded from the recomputed sign data, so the hash cannot match.
      payload.vnp_Amount = ['12500000'];
      expect(() => gateway().verifyIpn(payload)).toThrow(GatewaySignatureError);
    });
  });

  describe('queryStatus / refund', () => {
    it('answers "no conclusive result" — the original transaction date is not recoverable', async () => {
      await expect(gateway().queryStatus()).resolves.toBeNull();
    });

    it('refuses the refund as a business failure, not a transport error', async () => {
      const refund = await gateway().refund({
        orderId: ORDER_ID,
        providerTransactionId: '14000001',
        requestId: 'refund-1',
        amount: AMOUNT,
        description: 'refund',
      });
      expect(refund.succeeded).toBe(false);
      expect(refund.providerRefundId).toBeNull();
      expect(refund.failureReason).toMatch(/vnp_TransactionDate/);
    });
  });
});
