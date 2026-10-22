/**
 * "HH:mm" for showtime/booking reads.
 *
 * Wall-clock convention: `date` / `time` columns carry no zone, and the pg
 * driver adapter decodes them into a UTC-encoded Date (the cinema wall clock
 * lives in the UTC fields), so the clock is read with UTC getters and never
 * converted — see `common/utils/time-zone.ts` for the conversion to an
 * instant. Persisted instants (`createdAt`, `expiresAt`, `usedAt`, ...) are
 * `timestamptz` and the DB session is pinned to UTC (see `PrismaService`).
 * A string is assumed to be `HH:mm[:ss]` and is truncated.
 */
export function formatTime(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 5);

  const hours = String(value.getUTCHours()).padStart(2, '0');
  const minutes = String(value.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
