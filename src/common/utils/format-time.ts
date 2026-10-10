/**
 * "HH:mm" formatting shared by the showtime and booking read paths.
 *
 * A `Date` is read in the server's local time (the column is a `time`, i.e. a
 * wall-clock value, so no zone conversion must happen); a string is assumed to
 * already be "HH:mm", or "HH:mm:ss", and is truncated.
 */
export function formatTime(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 5);

  const hours = String(value.getHours()).padStart(2, '0');
  const minutes = String(value.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
