/**
 * Whitelist for `GET /admin/movies?sort=` — each key maps to exactly one
 * `MovieOrderByWithRelationInput` in the repository, so a request can never
 * smuggle an arbitrary Prisma order clause.
 */
export const ADMIN_MOVIE_SORT_FIELDS = [
  'title',
  'status',
  'releaseDate',
  'duration',
  'rating',
  'createdAt',
] as const;

export type AdminMovieSortField = (typeof ADMIN_MOVIE_SORT_FIELDS)[number];
