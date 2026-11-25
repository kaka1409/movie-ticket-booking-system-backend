import { z } from 'zod';
import { MovieStatus } from 'src/generated/prisma/client';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { toDateKey } from 'src/common/utils/date-key.util';

/** Wishlist item row for GET /wishlist?lang=: entry timestamps plus the movie card payload (status included for FE filtering). */
const WishlistMovieRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  posterUrl: z.string().nullable(),
  rating: z
    .unknown()
    .transform((value) => (value == null ? null : Number(value))),
  duration: z.number().nullable(),
  ageRating: z.object({ name: z.string() }).nullable(),
  status: z.enum(MovieStatus),
  releaseDate: z.date().nullable(),
  genres: z.array(
    z.object({
      genre: z
        .object({ name: z.string(), nameVi: z.string().nullable() })
        .nullable(),
    }),
  ),
});

const WishlistItemRowSchema = z.object({
  movieId: z.string(),
  createdAt: z.date(),
  movie: WishlistMovieRowSchema,
});

export const makeWishlistItemSchema = (lang: SupportedLocale) =>
  WishlistItemRowSchema.transform((row) => {
    const genresList = row.movie.genres.map(
      (item) =>
        pickLocaleText(item.genre?.name, item.genre?.nameVi, lang) || '',
    );
    return {
      movieId: row.movieId,
      addedAt: row.createdAt.toISOString(),
      movie: {
        id: row.movie.id,
        slug: row.movie.slug,
        title: row.movie.title,
        genre: genresList.filter(Boolean).join(', '),
        genres: genresList,
        rating: row.movie.rating,
        duration: row.movie.duration ?? 0,
        src: row.movie.posterUrl ?? undefined,
        posterUrl: row.movie.posterUrl ?? undefined,
        status: row.movie.status,
        ageRating: row.movie.ageRating?.name ?? '',
        releaseDate: row.movie.releaseDate
          ? toDateKey(row.movie.releaseDate)
          : '',
      },
    };
  });

export type WishlistItemResponse = z.output<
  ReturnType<typeof makeWishlistItemSchema>
>;
