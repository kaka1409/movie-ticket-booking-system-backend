import type { RelatedMovieRow } from '../interfaces/related-movie-row.interface';

export interface RankRelatedMoviesContext {
  /** Genre ids of the movie we are ranking against. */
  genreIds: string[];
  /** Status of the movie we are ranking against (preferred when ranking). */
  status: string;
  /** Number of rows to keep after ranking. */
  limit: number;
}

/**
 * Rank candidate movies by overlap with the source movie: most shared genres
 * first, then same status, then rating, then release date. Pure — the
 * repository supplies the (over-fetched) candidate set; this function never
 * touches the database. Over-fetch + rank is used instead of SQL because
 * Prisma cannot ORDER BY an aggregate count of shared join rows.
 */
export function rankRelatedMovies<T extends RelatedMovieRow>(
  rows: T[],
  context: RankRelatedMoviesContext,
): T[] {
  const sourceGenres = new Set(context.genreIds);

  const scored = rows.map((row) => {
    const shared = row.genres.reduce(
      (count, entry) => (sourceGenres.has(entry.genreId) ? count + 1 : count),
      0,
    );
    return { row, shared };
  });

  scored.sort((left, right) => {
    if (right.shared !== left.shared) return right.shared - left.shared;
    const sameStatusLeft = left.row.status === context.status ? 1 : 0;
    const sameStatusRight = right.row.status === context.status ? 1 : 0;
    if (sameStatusRight !== sameStatusLeft)
      return sameStatusRight - sameStatusLeft;
    // NULL means "no review yet" — it ranks below every real score.
    const ratingLeft = Number(left.row.rating ?? -1);
    const ratingRight = Number(right.row.rating ?? -1);
    if (ratingRight !== ratingLeft) return ratingRight - ratingLeft;
    const dateLeft = left.row.releaseDate
      ? new Date(left.row.releaseDate).getTime()
      : 0;
    const dateRight = right.row.releaseDate
      ? new Date(right.row.releaseDate).getTime()
      : 0;
    return dateRight - dateLeft;
  });

  return scored.slice(0, context.limit).map((entry) => entry.row);
}
