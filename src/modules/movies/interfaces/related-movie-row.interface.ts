/**
 * Shape of a candidate row fed to the related-movies ranker: the subset of
 * `Movie` columns the repository selects for ranking (genre ids, status,
 * rating, release date). Distinct from `MovieViewInput` because the ranker
 * needs `status` and `genreId`, which the card mapper does not.
 */
export interface RelatedMovieRow {
  id: string;
  status: string;
  rating: unknown;
  releaseDate: Date | string | null;
  genres: { genreId: string }[];
}
