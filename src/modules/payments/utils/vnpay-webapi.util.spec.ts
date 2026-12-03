import { signVnpay, verifyVnpaySignature } from './vnpay-signature.util';
import {
  buildVnpayRefundRequestSignData,
  buildVnpayWebapiResponseSignData,
} from './vnpay-webapi.util';

const SECRET = 'TESTSECRET123';

/**
 * Golden vectors: the pipe-joined sign-data strings and their HMAC-SHA512
 * digests were computed independently (node crypto) for these fixed
 * parameters — the same field order VNPay's querydr/refund docs specify.
 */
const GOLDEN_REQUEST_PARAMS = {
  vnp_RequestId: 'RF-0000000000000000000000000001',
  vnp_Version: '2.1.0',
  vnp_Command: 'refund',
  vnp_TmnCode: 'DEMOV210',
  vnp_TransactionType: '02',
  vnp_TxnRef: '50532D4142434431323334',
  vnp_Amount: '12500000',
  vnp_OrderInfo: 'PrimeSeat refund r-1',
  vnp_TransactionNo: '14000001',
  vnp_TransactionDate: '20261022100500',
  vnp_CreateBy: 'PrimeSeat',
  vnp_CreateDate: '20261022153000',
  vnp_IpAddr: '127.0.0.1',
};

const GOLDEN_REQUEST_SIGN_DATA =
  'RF-0000000000000000000000000001|2.1.0|refund|DEMOV210|02|50532D4142434431323334|12500000|14000001|20261022100500|PrimeSeat|20261022153000|127.0.0.1|PrimeSeat refund r-1';
const GOLDEN_REQUEST_HASH =
  '096c825a2deb6742976be5853e5e55ced65249838abadd5f58d7b4e5b8334b106f8be0ed08cc6646125cbb17dcbfbb2a3cc031f247718495992a9ae48f9237e3';

const GOLDEN_RESPONSE: Record<string, unknown> = {
  vnp_ResponseId: '20261129103000123',
  vnp_Command: 'refund',
  vnp_ResponseCode: '00',
  vnp_Message: 'Success',
  vnp_TmnCode: 'DEMOV210',
  vnp_TxnRef: '50532D4142434431323334',
  vnp_Amount: '12500000',
  vnp_BankCode: 'NCB',
  vnp_PayDate: '20261022103000',
  vnp_TransactionNo: '14000001',
  vnp_TransactionType: '02',
  vnp_TransactionStatus: '00',
  vnp_OrderInfo: 'PrimeSeat refund r-1',
  vnp_SecureHash: 'ignored-by-sign-data',
};

const GOLDEN_RESPONSE_SIGN_DATA =
  '20261129103000123|refund|00|Success|DEMOV210|50532D4142434431323334|12500000|NCB|20261022103000|14000001|02|00|PrimeSeat refund r-1||';
const GOLDEN_RESPONSE_HASH =
  '1be2b5434a35befbbe46f5c12cc1cc9c697d332412304dadcca3d3bb4c7d27d0760474173d834cac5fed527ef0086679fd94c062bb6c8fdb15a914b91fd49b4f';

describe('buildVnpayRefundRequestSignData', () => {
  it('joins the documented fields with pipes, in order, unencoded', () => {
    expect(buildVnpayRefundRequestSignData(GOLDEN_REQUEST_PARAMS)).toBe(
      GOLDEN_REQUEST_SIGN_DATA,
    );
  });

  it('reproduces the golden HMAC-SHA512 digest', () => {
    const signData = buildVnpayRefundRequestSignData(GOLDEN_REQUEST_PARAMS);
    expect(signVnpay(signData, SECRET)).toBe(GOLDEN_REQUEST_HASH);
  });
});

describe('buildVnpayWebapiResponseSignData', () => {
  it('joins the documented response fields with pipes, in order', () => {
    expect(buildVnpayWebapiResponseSignData(GOLDEN_RESPONSE)).toBe(
      GOLDEN_RESPONSE_SIGN_DATA,
    );
  });

  it('excludes vnp_SecureHash and unknown fields', () => {
    const data = buildVnpayWebapiResponseSignData({
      ...GOLDEN_RESPONSE,
      vnp_SecureHash: GOLDEN_RESPONSE_HASH,
      extra: 'ignored',
    });
    expect(data).toBe(GOLDEN_RESPONSE_SIGN_DATA);
    expect(data).not.toContain(GOLDEN_RESPONSE_HASH);
    expect(data).not.toContain('ignored');
  });

  it('keeps empty slots for absent optional fields and stringifies numbers', () => {
    const data = buildVnpayWebapiResponseSignData({
      vnp_ResponseId: 'R1',
      vnp_Command: 'refund',
      vnp_ResponseCode: '91',
      vnp_Message: 'Not found',
      vnp_TmnCode: 'DEMOV210',
      vnp_TxnRef: 'ABC',
      vnp_Amount: 12500000, // JSON number -> its digits
      // vnp_BankCode and vnp_PayDate absent -> empty slots
      vnp_TransactionNo: '14000001',
      vnp_TransactionType: '02',
      vnp_TransactionStatus: '02',
      vnp_OrderInfo: 'info',
      vnp_PromotionCode: 'PROMO10',
      vnp_PromotionAmount: '1000000',
    });
    // BankCode and PayDate are absent -> two consecutive empty slots.
    expect(data).toBe(
      'R1|refund|91|Not found|DEMOV210|ABC|12500000|||14000001|02|02|info|PROMO10|1000000',
    );
    expect(data.split('|')).toHaveLength(15);
  });

  it('reproduces the golden response HMAC-SHA512 digest', () => {
    const signData = buildVnpayWebapiResponseSignData(GOLDEN_RESPONSE);
    expect(signVnpay(signData, SECRET)).toBe(GOLDEN_RESPONSE_HASH);
    expect(verifyVnpaySignature(signData, GOLDEN_RESPONSE_HASH, SECRET)).toBe(
      true,
    );
  });
});
