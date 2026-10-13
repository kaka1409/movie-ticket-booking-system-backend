import { z } from 'zod';

/**
 * Review row shape for `GET /reviews` (list), `POST /reviews` and
 * `PATCH /reviews/:reviewId` — all three return the same envelope.
 *
 * `comment`/`avatarUrl` fall back to `''` (never `null`): the FE review cards
 * render these unconditionally, a contract carried over from the hand mapper.
 */
const ReviewUserRowSchema = z.object({
  id: z.string(),
  fullname: z.string(),
  avatarUrl: z.string().nullable(),
});

const ReviewUserResponseSchema = ReviewUserRowSchema.transform((user) => ({
  id: user.id,
  name: user.fullname,
  avatarUrl: user.avatarUrl ?? '',
}));

const ReviewResponseRowSchema = z.object({
  id: z.string(),
  userId: z.string(),
  rating: z.number(),
  comment: z.string().nullable(),
  createdAt: z.date(),
  user: ReviewUserRowSchema,
});

export const ReviewResponseSchema = ReviewResponseRowSchema.transform(
  (review) => ({
    id: review.id,
    userId: review.userId,
    rating: review.rating,
    comment: review.comment ?? '',
    createdAt: review.createdAt.toISOString(),
    user: ReviewUserResponseSchema.parse(review.user),
  }),
);

export type ReviewResponse = z.output<typeof ReviewResponseSchema>;
