import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** mapMovie input: structural view over list/detail row shapes (optional ??-guarded fields). */
export interface MovieViewInput {
  id: string;
  title: string;
  slug?: string;
  rating?: unknown;
  duration?: number | null;
  posterUrl?: string | null;
  synopsis?: string | null;
  synopsisVi?: string | null;
  director?: string | null;
  language?: string | null;
  ageRating?: { name?: string | null } | null;
  featuredLabel?: string | null;
  featuredLabelVi?: string | null;
  featuredDescription?: string | null;
  featuredDescriptionVi?: string | null;
  releaseDate?: Date | string | null;
  genres?:
    | {
        genre?: { name?: string | null; nameVi?: string | null } | null;
        name?: string | null;
      }[]
    | null;
  castMembers?:
    | {
        castMember?: { name?: string | null; imageUrl?: string | null } | null;
        roleName?: string | null;
      }[]
    | null;
}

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
    rating: Number(movie.rating),
    duration: movie.duration ?? 0,
    src: movie.posterUrl ?? undefined,
    posterUrl: movie.posterUrl ?? undefined,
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
        : movie.releaseDate.toISOString().slice(0, 10)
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
