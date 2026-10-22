import {
  getShowtimeEnd,
  getShowtimeStart,
  isShowtimeInFuture,
} from './showtime-time';
import { wallClockDate, wallClockTime } from './showtime-fixture';

/**
 * Fixtures carry the cinema wall clock in the UTC fields (see `time-zone.ts`)
 * and assertions are absolute instants, so these specs hold on any host
 * timezone (dev runs in Asia/Bangkok, prod containers run in UTC).
 */
function showtime() {
  return {
    date: wallClockDate(2026, 10, 20),
    startTime: wallClockTime(19, 0),
    endTime: wallClockTime(21, 0),
  };
}

describe('showtime-time', () => {
  it('combines date + clock time into a cinema-zone instant', () => {
    // 2026-10-20 19:00 / 21:00 in Vietnam = 12:00 / 14:00 UTC.
    expect(getShowtimeStart(showtime()).toISOString()).toBe(
      '2026-10-20T12:00:00.000Z',
    );
    expect(getShowtimeEnd(showtime()).toISOString()).toBe(
      '2026-10-20T14:00:00.000Z',
    );
  });

  it('reports a showtime in the future', () => {
    const before = new Date('2026-10-20T11:59:00.000Z');

    expect(isShowtimeInFuture(showtime(), before)).toBe(true);
  });

  it('reports a showtime in the past', () => {
    const after = new Date('2026-10-20T12:01:00.000Z');

    expect(isShowtimeInFuture(showtime(), after)).toBe(false);
  });

  it('rolls an overnight showtime end over to the next day', () => {
    const st = {
      date: wallClockDate(2026, 10, 20),
      startTime: wallClockTime(22, 0),
      endTime: wallClockTime(1, 15),
    };

    // Starts 2026-10-20 22:00 +07 = 15:00Z → ends 2026-10-21 01:15 +07 = 18:15Z.
    expect(getShowtimeEnd(st).toISOString()).toBe('2026-10-20T18:15:00.000Z');
    expect(getShowtimeEnd(st).getTime()).toBeGreaterThan(
      getShowtimeStart(st).getTime(),
    );
  });

  it('treats an end clock equal to the start clock as the next day', () => {
    const st = {
      date: wallClockDate(2026, 10, 20),
      startTime: wallClockTime(23, 0),
      endTime: wallClockTime(23, 0),
    };

    expect(getShowtimeEnd(st).getTime() - getShowtimeStart(st).getTime()).toBe(
      24 * 3_600_000,
    );
  });
});
