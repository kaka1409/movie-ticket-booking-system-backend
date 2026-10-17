import {
  getShowtimeEnd,
  getShowtimeStart,
  isShowtimeInFuture,
} from './showtime-time';

/**
 * Local construction — `formatTime` reads local hours, so UTC-string fixtures
 * would shift by the machine timezone (e.g. +7 → 02:00).
 */
function showtime(date = new Date(2026, 9, 20)) {
  return {
    date,
    startTime: new Date(1970, 0, 1, 19, 0),
    endTime: new Date(1970, 0, 1, 21, 0),
  };
}

describe('showtime-time', () => {
  it('combines date + clock time into real timestamps', () => {
    const st = showtime();

    // 2026-10-20 19:00 and 21:00 local — the date part must survive.
    expect(getShowtimeStart(st).getFullYear()).toBe(2026);
    expect(getShowtimeStart(st).getHours()).toBe(19);
    expect(getShowtimeEnd(st).getHours()).toBe(21);
    expect(getShowtimeEnd(st).getTime()).toBeGreaterThan(
      getShowtimeStart(st).getTime(),
    );
  });

  it('reports a showtime in the future', () => {
    const st = showtime();
    const before = new Date(2026, 9, 20, 18, 0);

    expect(isShowtimeInFuture(st, before)).toBe(true);
  });

  it('reports a showtime in the past', () => {
    const st = showtime();
    const after = new Date(2026, 9, 20, 20, 0);

    expect(isShowtimeInFuture(st, after)).toBe(false);
  });

  it('rolls an overnight showtime end over to the next day', () => {
    const st = {
      date: new Date(2026, 9, 20),
      startTime: new Date(1970, 0, 1, 22, 0),
      endTime: new Date(1970, 0, 1, 1, 15),
    };

    const end = getShowtimeEnd(st);

    // Starts 2026-10-20 22:00 → ends 2026-10-21 01:15 (after the start).
    expect(end.getDate()).toBe(21);
    expect(end.getHours()).toBe(1);
    expect(end.getTime()).toBeGreaterThan(getShowtimeStart(st).getTime());
  });
});
