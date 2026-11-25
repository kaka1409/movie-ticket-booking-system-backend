import { toDateKey } from './date-key.util';

describe('toDateKey', () => {
  it('decodes a UTC-midnight-encoded date column to YYYY-MM-DD', () => {
    // How the pg adapter decodes a `date` column: UTC midnight, no zone.
    expect(toDateKey(new Date('2026-10-06T00:00:00.000Z'))).toBe('2026-10-06');
  });

  it('keeps the UTC calendar day regardless of host timezone', () => {
    // 23:30 UTC is already the next day in Ho Chi Minh City — a `date`
    // column never carries that instant, so the UTC day is the answer.
    expect(toDateKey(new Date('2026-10-06T23:30:00.000Z'))).toBe('2026-10-06');
  });

  it('zero-pads month and day', () => {
    expect(toDateKey(new Date('2027-01-05T00:00:00.000Z'))).toBe('2027-01-05');
  });
});
