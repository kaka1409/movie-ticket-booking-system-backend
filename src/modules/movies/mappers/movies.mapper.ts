import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import type { MovieViewInput } from '../interfaces/movie-view-input.interface';
import type { AdminMovieRow } from '../interfaces/admin-movie-row.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Aggregate mapper for the movie card / detail payload: joins genres + cast
 * into the localized shape the frontend expects. Owns the `Decimal → number`
 * and `Date → YYYY-MM-DD` conversions so services never hand-build literals.
 */
export function mapMovie(movie: MovieViewInput, lang: SupportedLocale) {
  const genresList = movie.genres
    ? movie.genres.map(
        (item) =>
          pickLocaleText(item.genre?.name, item.genre?.nameVi, lang) ||
          item.name,
      )
    : [];

  return {
    id: movie.id,
    title: movie.title,
    slug: movie.slug,
    genre: genresList.join(', '),
    genres: genresList,
    rating: movie.rating == null ? null : Number(movie.rating),
    duration: movie.duration ?? 0,
    src: movie.posterUrl ?? undefined,
    posterUrl: movie.posterUrl ?? undefined,
    trailerUrl: movie.trailerUrl ?? undefined,
    synopsis: pickLocaleText(movie.synopsis, movie.synopsisVi, lang, ''),
    director: movie.director ?? '',
    language: movie.language ?? '',
    ageRating: movie.ageRating?.name ?? '',
    featuredLabel: pickLocaleText(
      movie.featuredLabel,
      movie.featuredLabelVi,
      lang,
      '',
    ),
    featuredDescription: pickLocaleText(
      movie.featuredDescription,
      movie.featuredDescriptionVi,
      lang,
      '',
    ),
    releaseDate: movie.releaseDate
      ? typeof movie.releaseDate === 'string'
        ? movie.releaseDate
        : toDateKey(movie.releaseDate)
      : '',
    cast: movie.castMembers
      ? movie.castMembers.map((item) => ({
          name: item.castMember?.name ?? '',
          role: item.roleName ?? '',
          src: item.castMember?.imageUrl ?? '',
        }))
      : [],
  };
}

/**
 * Admin row flattening: nested `ageRating` becomes `ageRatingId` +
 * `ageRatingName` and genre entries unwrap one level, so
 * `AdminMovieResponseSchema` parses the flat wire shape.
 */
export function mapAdminMovie(row: AdminMovieRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    status: row.status,
    posterUrl: row.posterUrl,
    trailerUrl: row.trailerUrl,
    synopsis: row.synopsis,
    synopsisVi: row.synopsisVi,
    director: row.director,
    language: row.language,
    duration: row.duration,
    releaseDate: row.releaseDate,
    ageRatingId: row.ageRating?.id ?? null,
    ageRatingName: row.ageRating?.name ?? null,
    rating: row.rating == null ? null : Number(row.rating),
    isFeatured: row.isFeatured,
    featuredLabel: row.featuredLabel,
    featuredLabelVi: row.featuredLabelVi,
    featuredDescription: row.featuredDescription,
    featuredDescriptionVi: row.featuredDescriptionVi,
    featuredFrom: row.featuredFrom,
    featuredTo: row.featuredTo,
    featuredOrder: row.featuredOrder,
    genres: row.genres.map((entry) => ({
      id: entry.genre.id,
      name: entry.genre.name,
      nameVi: entry.genre.nameVi,
    })),
  };
}
