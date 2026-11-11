/**
 * The public seat map derives cell `kind` from `seatType.name.toLowerCase()`
 * and detects SweetBox pairs by exact `'SweetBox'` — names outside this set
 * silently degrade to plain seats, so admin writes stay inside it.
 */
export const CANONICAL_SEAT_TYPE_NAMES = [
  'Standard',
  'VIP',
  'SweetBox',
] as const;

export type CanonicalSeatTypeName = (typeof CANONICAL_SEAT_TYPE_NAMES)[number];
