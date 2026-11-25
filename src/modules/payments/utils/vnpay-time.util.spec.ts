import { formatVnpayDateTime, parseVnpayDateTime } from './vnpay-time.util';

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
