/**
 * Showtime `endTime` from the movie duration, mirroring the demo schedule
 * loader (`prisma/sql/seed_showtimes_rolling.sql`):
 * `end = start + duration + 15 min cleaning buffer`, wall clock so it can
 * wrap past midnight (one midnight max — two rollovers is unrepresentable:
 * the `time` column and `getShowtimeEnd` both read a single day). Returns
 * `null` when the slot cannot be expressed that way.
 */
export const SHOWTIME_CLEANING_BUFFER_MINUTES = 15;

export function computeShowtimeEndTime(
  startTime: Date,
  durationMinutes: number,
): Date | null {
  const startMinutes = startTime.getUTCHours() * 60 + startTime.getUTCMinutes();
  const total =
    startMinutes + durationMinutes + SHOWTIME_CLEANING_BUFFER_MINUTES;

  if (total >= 2 * 24 * 60) return null;

  const end = total % (24 * 60);
  return new Date(Date.UTC(1970, 0, 1, Math.floor(end / 60), end % 60));
}
