export const FEATURED_STATES = [
  'flagged',
  'active',
  'scheduled',
  'expired',
] as const;

export type FeaturedState = (typeof FEATURED_STATES)[number];
