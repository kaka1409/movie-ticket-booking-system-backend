import { parseDuration, DEFAULT_DURATION_MS } from './duration';

describe('parseDuration', () => {
  it('parses days, hours and minutes', () => {
    expect(parseDuration('7d')).toBe(7 * 24 * 60 * 60 * 1000);
    expect(parseDuration('12h')).toBe(12 * 60 * 60 * 1000);
    expect(parseDuration('15m')).toBe(15 * 60 * 1000);
  });

  it('parses seconds (auth cookie maxAge uses REFRESH_TOKEN_EXPIRES_IN)', () => {
    expect(parseDuration('45s')).toBe(45 * 1000);
  });

  it('falls back to 30 days on malformed input', () => {
    expect(parseDuration('')).toBe(DEFAULT_DURATION_MS);
    expect(parseDuration('bogus')).toBe(DEFAULT_DURATION_MS);
    expect(parseDuration('30x')).toBe(DEFAULT_DURATION_MS);
  });
});
