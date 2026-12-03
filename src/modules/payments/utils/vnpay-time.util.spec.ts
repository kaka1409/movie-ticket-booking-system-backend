import {
  formatVnpayDateTime,
  parseVnpayDateTime,
  readVnpayCreateDate,
} from './vnpay-time.util';

describe('vnpay-time.util', () => {
  it('formats an instant as yyyyMMddHHmmss in GMT+7', () => {
    // 2026-10-22T03:15:30Z is 10:15:30 in Ho Chi Minh City.
    expect(formatVnpayDateTime(new Date('2026-10-22T03:15:30.000Z'))).toBe(
      '20261022101530',
    );
  });

  it('parses yyyyMMddHHmmss GMT+7 back to the same instant', () => {
    expect(parseVnpayDateTime('20261022101530')?.toISOString()).toBe(
      '2026-10-22T03:15:30.000Z',
    );
  });

  it('round-trips across the UTC day boundary', () => {
    const instant = new Date('2026-01-01T18:00:00.000Z'); // 01:00 GMT+7 next day
    expect(parseVnpayDateTime(formatVnpayDateTime(instant))?.getTime()).toBe(
      instant.getTime(),
    );
  });

  it('returns null for missing or malformed input', () => {
    expect(parseVnpayDateTime(null)).toBeNull();
    expect(parseVnpayDateTime('')).toBeNull();
    expect(parseVnpayDateTime('2026-10-22')).toBeNull();
    expect(parseVnpayDateTime('20261322101530')).toBeNull();
  });

  it('throws on an invalid Date', () => {
    expect(() => formatVnpayDateTime(new Date('nope'))).toThrow(
      /invalid date/i,
    );
  });
});

describe('readVnpayCreateDate', () => {
  it('recovers vnp_CreateDate from a persisted pay URL', () => {
    const payUrl =
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Version=2.1.0&vnp_Command=pay&vnp_TmnCode=DEMOV210&vnp_CreateDate=20261022100500&vnp_SecureHash=abc';
    expect(readVnpayCreateDate(payUrl)).toBe('20261022100500');
  });

  it('returns null for absent, malformed or non-stamp values', () => {
    expect(readVnpayCreateDate(null)).toBeNull();
    expect(readVnpayCreateDate(undefined)).toBeNull();
    expect(readVnpayCreateDate('')).toBeNull();
    expect(readVnpayCreateDate('not-a-url')).toBeNull();
    expect(
      readVnpayCreateDate('https://x.vn/pay?vnp_CreateDate=not-a-date'),
    ).toBeNull();
    expect(
      readVnpayCreateDate('https://x.vn/pay?vnp_TmnCode=DEMOV210'),
    ).toBeNull();
  });
});
