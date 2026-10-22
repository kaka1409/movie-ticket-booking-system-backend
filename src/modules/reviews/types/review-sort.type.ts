export const REVIEW_SORT_OPTIONS = ['recent', 'highest', 'lowest'] as const;

export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number];
