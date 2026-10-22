import {
  CINEMA_TIME_ZONE,
  todayInZone,
  wallClockToInstant,
  zoneOffsetMs,
} from './time-zone';

/**
 * Every assertion is an absolute instant, so these specs hold on any host
 * timezone (dev runs in Asia/Bangkok, prod containers run in UTC).
 */
describe('zoneOffsetMs', () => {
  it('reports the +7 h offset of the cinema zone', () => {
    expect(zoneOffsetMs(new Date('2026-10-06T02:05:00.000Z'))).toBe(
      7 * 3_600_000,
    );
  });
});

describe('wallClockToInstant', () => {
  it('turns a cinema wall clock into the matching instant', () => {
    // 2026-10-06 09:05 in Vietnam = 02:05 UTC.
    expect(
      wallClockToInstant({
        year: 2026,
        month: 10,
        day: 6,
        hours: 9,
        minutes: 5,
      }).toISOString(),
    ).toBe('2026-10-06T02:05:00.000Z');
  });

  it('keeps midnight on the same calendar day', () => {
    expect(
      wallClockToInstant({
        year: 2026,
        month: 10,
        day: 6,
        hours: 0,
        minutes: 0,
      }).toISOString(),
    ).toBe('2026-10-05T17:00:00.000Z');
  });

  it('defaults to the cinema zone', () => {
    const wall = { year: 2026, month: 1, day: 1, hours: 21, minutes: 0 };
    expect(wallClockToInstant(wall).toISOString()).toBe(
      wallClockToInstant(wall, CINEMA_TIME_ZONE).toISOString(),
    );
  });
});

describe('todayInZone', () => {
  it('returns the cinema date encoded as UTC midnight', () => {
    // 17:30 UTC is already the next day (00:30) in Vietnam.
    expect(
      todayInZone(new Date('2026-10-20T17:30:00.000Z')).toISOString(),
    ).toBe('2026-10-21T00:00:00.000Z');
  });

  it('does not roll over in the middle of the cinema day', () => {
    expect(
      todayInZone(new Date('2026-10-20T16:59:00.000Z')).toISOString(),
    ).toBe('2026-10-20T00:00:00.000Z');
  });
});
