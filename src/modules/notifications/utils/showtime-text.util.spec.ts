import { formatShowtimeNotice } from './showtime-text.util';

/** 09:30 UTC is 16:30 in the cinema zone (Asia/Ho_Chi_Minh, +7). */
const SHOWTIME_ISO = '2026-11-02T09:30:00.000Z';

describe('formatShowtimeNotice', () => {
  it('renders the cinema wall clock, never the UTC one', () => {
    const text = formatShowtimeNotice(SHOWTIME_ISO, 'en');

    expect(text).toContain('16:30');
    expect(text).not.toContain('09:30');
  });

  it('rolls the date over when the cinema clock is on the next day', () => {
    // 18:00Z + 7 h = 01:00 on the following day in Vietnam.
    const text = formatShowtimeNotice('2026-11-02T18:00:00.000Z', 'en');

    expect(text).toContain('01:00');
    expect(text).toContain('03');
  });

  it('formats the same instant for both locales', () => {
    for (const lang of ['en', 'vn'] as const) {
      expect(formatShowtimeNotice(SHOWTIME_ISO, lang)).toContain('16:30');
    }
  });
});
