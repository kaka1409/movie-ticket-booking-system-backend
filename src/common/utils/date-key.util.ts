/**
 * Decode a Prisma `date` column to the 'YYYY-MM-DD' wire string.
 *
 * The pg driver adapter decodes `date` into a *UTC-midnight-encoded* Date
 * (`2026-10-06` -> `2026-10-06T00:00:00.000Z`), so the calendar day lives in
 * the UTC fields — `toISOString().slice(0, 10)` is exact and never touches
 * the host timezone. Do NOT use this on `timestamptz` columns: a real
 * instant's UTC date can differ from the wall-clock day the cinema means.
 */
export function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}
