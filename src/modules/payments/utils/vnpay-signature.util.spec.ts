import {
  buildVnpaySignData,
  signVnpay,
  verifyVnpaySignature,
} from './vnpay-signature.util';

const SECRET = 'TESTSECRET123';

/**
 * Golden vector: the sorted sign-data string and its HMAC-SHA512 were
 * computed independently (node crypto) for these fixed parameters — the same
 * shape VNPay's own payment-URL example uses.
 */
const GOLDEN_PARAMS = {
  vnp_Version: '2.1.0',
  vnp_Command: 'pay',
  vnp_TmnCode: 'DEMOV210',
  vnp_Amount: '1806000',
  vnp_CurrCode: 'VND',
  vnp_TxnRef: '5',
  vnp_OrderInfo: 'Thanh toan don hang :5',
  vnp_OrderType: 'other',
  vnp_Locale: 'vn',
  vnp_ReturnUrl: 'https://domainmerchant.vn/ReturnUrl',
  vnp_IpnUrl: 'https://api.example.com/api/v1/payments/ipn/vnpay',
  vnp_IpAddr: '127.0.0.1',
  vnp_CreateDate: '20210801153333',
  vnp_ExpireDate: '20210801163333',
  vnp_SecureHashType: 'HMACSHA512',
};

const GOLDEN_SIGN_DATA =
  'vnp_Amount=1806000&vnp_Command=pay&vnp_CreateDate=20210801153333&vnp_CurrCode=VND&vnp_ExpireDate=20210801163333&vnp_IpAddr=127.0.0.1&vnp_IpnUrl=https%3A%2F%2Fapi.example.com%2Fapi%2Fv1%2Fpayments%2Fipn%2Fvnpay&vnp_Locale=vn&vnp_OrderInfo=Thanh+toan+don+hang+%3A5&vnp_OrderType=other&vnp_ReturnUrl=https%3A%2F%2Fdomainmerchant.vn%2FReturnUrl&vnp_TmnCode=DEMOV210&vnp_TxnRef=5&vnp_Version=2.1.0';
const GOLDEN_HASH =
  '4caaba42cc96d4b81c181f927db83fc394f5cfa397bdc1593765945d271907f1d67b5db76048ec4d3312bf840ff4f19add8806b4d8eed683dfabf8adf383054a';

describe('buildVnpaySignData', () => {
  it('sorts vnp_* params alphabetically and URL-encodes values', () => {
    expect(buildVnpaySignData(GOLDEN_PARAMS)).toBe(GOLDEN_SIGN_DATA);
  });

  it('excludes the hash fields and non-vnp params', () => {
    const data = buildVnpaySignData({
      ...GOLDEN_PARAMS,
      vnp_SecureHash: 'deadbeef',
      other_param: 'ignored',
    });
    expect(data).toBe(GOLDEN_SIGN_DATA);
    expect(data).not.toContain('deadbeef');
    expect(data).not.toContain('other_param');
  });

  it('drops non-string values so a tampered array param cannot verify', () => {
    const data = buildVnpaySignData({
      vnp_TmnCode: 'DEMOV210',
      vnp_Amount: ['1', '2'],
    });
    expect(data).toBe('vnp_TmnCode=DEMOV210');
  });
});

describe('signVnpay / verifyVnpaySignature', () => {
  it('reproduces the golden HMAC-SHA512 digest', () => {
    expect(signVnpay(GOLDEN_SIGN_DATA, SECRET)).toBe(GOLDEN_HASH);
  });

  it('verifies a genuine signature', () => {
    expect(verifyVnpaySignature(GOLDEN_SIGN_DATA, GOLDEN_HASH, SECRET)).toBe(
      true,
    );
  });

  it('rejects a signature computed over tampered data', () => {
    const tampered = GOLDEN_SIGN_DATA.replace('1806000', '1806001');
    expect(verifyVnpaySignature(tampered, GOLDEN_HASH, SECRET)).toBe(false);
  });

  it('rejects a signature made with another secret', () => {
    expect(
      verifyVnpaySignature(GOLDEN_SIGN_DATA, GOLDEN_HASH, 'WRONGSECRET'),
    ).toBe(false);
  });

  it('accepts uppercase hex but rejects malformed values', () => {
    expect(
      verifyVnpaySignature(GOLDEN_SIGN_DATA, GOLDEN_HASH.toUpperCase(), SECRET),
    ).toBe(true);
    expect(verifyVnpaySignature(GOLDEN_SIGN_DATA, 'not-hex', SECRET)).toBe(
      false,
    );
    expect(verifyVnpaySignature(GOLDEN_SIGN_DATA, '', SECRET)).toBe(false);
  });
});
