/**
 * Whitelist for `GET /admin/reviews?sortBy=` — the header-column sort that
 * overrides the preset `sort` rankings (`recent`/`highest`/`lowest`/`helpful`).
 * `author`/`movie` order through to-one relations; `votes` is the denormalized
 * `upvoteCount` tally.
 */
export const ADMIN_REVIEW_SORT_FIELDS = [
  'createdAt',
  'rating',
  'votes',
  'author',
  'movie',
] as const;

export type AdminReviewSortField = (typeof ADMIN_REVIEW_SORT_FIELDS)[number];
