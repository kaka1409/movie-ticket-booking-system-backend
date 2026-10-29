import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Moderation row for `GET /reviews/deleted`: the same card `GET /reviews/me`
 * returns, plus the soft-delete stamp the queue is sorted and labelled by.
 * Kept apart from `makeMyReviewSchema` so the owner-facing shape stays stable.
 */
const ModerationReviewMovieRowSchema = z.object({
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

const ModerationReviewRowSchema = z.object({
  id: z.string(),
  rating: z.number(),
  comment: z.string().nullable(),
  createdAt: z.date(),
  deletedAt: z.date().nullable(),
  movie: ModerationReviewMovieRowSchema,
});

export const makeModerationReviewSchema = (lang: SupportedLocale) =>
  ModerationReviewRowSchema.transform((review) => {
    const genresList = review.movie.genres.map(
      (item) =>
        pickLocaleText(item.genre?.name, item.genre?.nameVi, lang) || '',
    );
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment ?? '',
      createdAt: review.createdAt.toISOString(),
      deletedAt: review.deletedAt?.toISOString(),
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

export type ModerationReviewResponse = z.output<
  ReturnType<typeof makeModerationReviewSchema>
>;
