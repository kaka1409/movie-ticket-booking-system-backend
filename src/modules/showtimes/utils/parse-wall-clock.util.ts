/**
 * Widening: parse a wall clock `HH:mm` string into a UTC-encoded Date (the
 * format `time` columns arrive in through the pg adapter — see
 * `common/utils/time-zone.ts`).
 */
export function parseWallClock(text: string): Date {
  const [hours, minutes] = text.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}
