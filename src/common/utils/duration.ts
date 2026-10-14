const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
export const DEFAULT_DURATION_MS = 30 * DAY_MS;

export function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([dhms])$/);
  if (!match) return DEFAULT_DURATION_MS;

  const value = parseInt(match[1], 10);
  switch (match[2]) {
    case 'd':
      return value * DAY_MS;
    case 'h':
      return value * HOUR_MS;
    case 'm':
      return value * MINUTE_MS;
    case 's':
      return value * 1000;
    default:
      return DEFAULT_DURATION_MS;
  }
}
