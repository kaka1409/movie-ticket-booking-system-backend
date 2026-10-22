import { CINEMA_TIME_ZONE, zoneOffsetMs } from './time-zone';

/**
 * Test-only fixtures for the encoded wall-clock convention (see `time-zone.ts`):
 * a `date` column decodes to a UTC-midnight Date and a `time` column to
 * `1970-01-01Thh:mmZ`, so specs must build the wall clock in the UTC fields.
 * Production code must never import this file.
 */
export interface ShowtimeColumns {
  date: Date;
  startTime: Date;
  endTime: Date;
}

/** `2026-10-20`, encoded the way a `date` column decodes. */
export function wallClockDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

/** `19:00`, encoded the way a `time` column decodes. */
export function wallClockTime(hours: number, minutes: number): Date {
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

/** Real instant → the `date` + `time` pair a column read would produce. */
function encode(instant: Date): { date: Date; time: Date } {
  // Shift the instant into the cinema zone, then read the UTC fields: that is
  // exactly the wall clock the adapter decodes into the Date.
  const wall = new Date(
    instant.getTime() + zoneOffsetMs(instant, CINEMA_TIME_ZONE),
  );
  return {
    date: wallClockDate(
      wall.getUTCFullYear(),
      wall.getUTCMonth() + 1,
      wall.getUTCDate(),
    ),
    time: wallClockTime(wall.getUTCHours(), wall.getUTCMinutes()),
  };
}

export function showtimeAround(
  start: Date,
  durationMinutes = 120,
): ShowtimeColumns {
  const startWall = encode(start);
  const endWall = encode(new Date(start.getTime() + durationMinutes * 60_000));
  return {
    date: startWall.date,
    startTime: startWall.time,
    endTime: endWall.time,
  };
}

/** Showtime starting `minutesFromNow` from `now` (negative = already started). */
export function showtimeStartingInMinutes(
  minutesFromNow: number,
  durationMinutes = 120,
  now: number = Date.now(),
): ShowtimeColumns {
  return showtimeAround(
    new Date(now + minutesFromNow * 60_000),
    durationMinutes,
  );
}

/** Showtime ending `minutesFromNow` from `now` (negative = already ended). */
export function showtimeEndingInMinutes(
  minutesFromNow: number,
  durationMinutes = 120,
  now: number = Date.now(),
): ShowtimeColumns {
  return showtimeAround(
    new Date(now + (minutesFromNow - durationMinutes) * 60_000),
    durationMinutes,
  );
}
