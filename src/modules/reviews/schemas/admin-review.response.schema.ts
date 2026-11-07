import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Moderation row for `GET /reviews/admin`: the review plus its author (admins
 * moderate other people's words, so the owner card is part of the payload) and
 * the movie card plus denormalized vote tallies the console sorts by.
 */
const AdminReviewMovieRowSchema = z.object({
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

const AdminReviewRowSchema = z.object({
  id: z.string(),
  rating: z.number(),
  comment: z.string().nullable(),
  createdAt: z.date(),
  deletedAt: z.date().nullable(),
  upvoteCount: z.number(),
  downvoteCount: z.number(),
  user: z.object({
    id: z.string(),
    fullname: z.string(),
    email: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  movie: AdminReviewMovieRowSchema,
});

export const makeAdminReviewSchema = (lang: SupportedLocale) =>
  AdminReviewRowSchema.transform((review) => {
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
      upvoteCount: review.upvoteCount,
      downvoteCount: review.downvoteCount,
      user: {
        id: review.user.id,
        fullname: review.user.fullname,
        email: review.user.email,
        avatarUrl: review.user.avatarUrl ?? undefined,
      },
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

export type AdminReviewResponse = z.output<
  ReturnType<typeof makeAdminReviewSchema>
>;
