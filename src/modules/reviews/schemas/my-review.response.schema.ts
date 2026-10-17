import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** Own-review row for GET /reviews/me: the review plus the movie card it belongs to. */
const MyReviewMovieRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  posterUrl: z.string().nullable(),
  genres: z.array(
    z.object({
      genre: z
        .object({ name: z.string(), nameVi: z.string().nullable() })
        .nullable(),
    }),
  ),
});

const MyReviewRowSchema = z.object({
  id: z.string(),
  rating: z.number(),
  comment: z.string().nullable(),
  createdAt: z.date(),
  movie: MyReviewMovieRowSchema,
});

export const makeMyReviewSchema = (lang: SupportedLocale) =>
  MyReviewRowSchema.transform((review) => {
    const genresList = review.movie.genres.map(
      (item) =>
        pickLocaleText(item.genre?.name, item.genre?.nameVi, lang) || '',
    );
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment ?? '',
      createdAt: review.createdAt.toISOString(),
      movie: {
        id: review.movie.id,
        slug: review.movie.slug,
        title: review.movie.title,
        genre: genresList.filter(Boolean).join(', '),
        src: review.movie.posterUrl ?? undefined,
        posterUrl: review.movie.posterUrl ?? undefined,
      },
    };
  });

export type MyReviewResponse = z.output<ReturnType<typeof makeMyReviewSchema>>;
