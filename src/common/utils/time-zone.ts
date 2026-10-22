/**
 * Cinema time zone + wall-clock <-> instant conversion.
 *
 * `date` / `time` columns carry no zone: the pg driver adapter decodes both
 * into a *UTC-encoded* Date (`2026-10-06` -> `2026-10-06T00:00:00.000Z`,
 * `09:05:00` -> `1970-01-01T09:05:00.000Z`), i.e. the wall clock lives in the
 * UTC fields. Reading those Date objects needs UTC getters, and turning a
 * pair of them into a real instant needs an explicit zone — never the host
 * timezone (a production container runs in UTC).
 */
export const CINEMA_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export interface WallClock {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
}

/** Wall-clock parts of `instant` in `timeZone`, as plain numbers. */
function wallClockParts(
  instant: Date,
  timeZone: string,
  withTime = true,
): WallClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    // h23 keeps midnight at 00 (en-US + hour12: false would yield 24).
    ...(withTime ? { hourCycle: 'h23' as const } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).formatToParts(instant);

  const read = (type: string, fallback = 0): number => {
    const found = parts.find((part) => part.type === type);
    return found ? Number(found.value) : fallback;
  };

  return {
    year: read('year'),
    month: read('month', 1),
    day: read('day', 1),
    hours: read('hour'),
    minutes: read('minute'),
  };
}

/**
 * Offset (ms) of `timeZone` at `instant`: (wall clock read as UTC) - instant.
 * `Asia/Ho_Chi_Minh` is a constant +7 h, but the formatter keeps this correct
 * for zones that observe DST.
 */
export function zoneOffsetMs(
  instant: Date,
  timeZone: string = CINEMA_TIME_ZONE,
): number {
  const { year, month, day, hours, minutes } = wallClockParts(
    instant,
    timeZone,
  );
  const asUtc = Date.UTC(year, month - 1, day, hours, minutes);
  // Compare whole minutes so a millisecond remainder cannot bias the offset.
  return asUtc - Math.floor(instant.getTime() / 60_000) * 60_000;
}

/**
 * Interpret a wall clock in `timeZone` as a real instant. Two passes: the
 * offset at the naive guess can differ from the offset at the result in a DST
 * zone, so the first guess is refined once.
 */
export function wallClockToInstant(
  wall: WallClock,
  timeZone: string = CINEMA_TIME_ZONE,
): Date {
  const naive = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hours,
    wall.minutes,
  );
  const guess = naive - zoneOffsetMs(new Date(naive), timeZone);
  return new Date(naive - zoneOffsetMs(new Date(guess), timeZone));
}

/**
 * Today in `timeZone`, encoded the way a `date` column decodes (UTC midnight),
 * so it can be compared against `date` filters directly.
 */
export function todayInZone(
  now: Date = new Date(),
  timeZone: string = CINEMA_TIME_ZONE,
): Date {
  const { year, month, day } = wallClockParts(now, timeZone, false);
  return new Date(Date.UTC(year, month - 1, day));
}
