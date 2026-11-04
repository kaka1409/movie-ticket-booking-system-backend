export const REVIEW_SORT_OPTIONS = [
  'recent',
  'highest',
  'lowest',
  'helpful',
] as const;

export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number];
