import {
  computeShowtimeEndTime,
  SHOWTIME_CLEANING_BUFFER_MINUTES,
} from './showtime-end-time.util';
import { parseWallClock } from './parse-wall-clock.util';

/** `end = start + duration + 15 min cleaning buffer`. */
describe('computeShowtimeEndTime', () => {
  it('adds the movie duration and the cleaning buffer', () => {
    expect(
      computeShowtimeEndTime(parseWallClock('09:00'), 90)?.toISOString(),
    ).toBe('1970-01-01T10:45:00.000Z');
  });

  it('wraps once past midnight', () => {
    expect(
      computeShowtimeEndTime(parseWallClock('23:00'), 60)?.toISOString(),
    ).toBe('1970-01-01T00:15:00.000Z');
  });

  /**
   * Boundary: total >= 2*24*60 needs TWO midnight rollovers (the `time` column
   * holds one day) → null. 23:00 + 24h + 15 = 2835 < 2880 is still a single
   * rollover slot (ends 23:15) — that case is covered by the next test.
   */
  it('returns null for a slot crossing two midnights', () => {
    expect(computeShowtimeEndTime(parseWallClock('23:45'), 24 * 60)).toBeNull();
    expect(
      computeShowtimeEndTime(
        parseWallClock('00:00'),
        3 * 24 * 60 - SHOWTIME_CLEANING_BUFFER_MINUTES,
      ),
    ).toBeNull();
  });

  it('keeps a 24h slot that only rolls one midnight (23:00 + 24h → ends 23:15)', () => {
    expect(
      computeShowtimeEndTime(parseWallClock('23:00'), 24 * 60)?.toISOString(),
    ).toBe('1970-01-01T23:15:00.000Z');
  });
});
