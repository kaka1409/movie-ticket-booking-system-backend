import { z } from 'zod';

/** Review shape (list/create/update): comment/avatarUrl → '' never null (FE renders unconditionally). */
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
  upvoteCount: z.number(),
  downvoteCount: z.number(),
  createdAt: z.date(),
  user: ReviewUserRowSchema,
});

export const ReviewResponseSchema = ReviewResponseRowSchema.transform(
  (review) => ({
    id: review.id,
    userId: review.userId,
    rating: review.rating,
    comment: review.comment ?? '',
    upvoteCount: review.upvoteCount,
    downvoteCount: review.downvoteCount,
    createdAt: review.createdAt.toISOString(),
    user: ReviewUserResponseSchema.parse(review.user),
  }),
);

export type ReviewResponse = z.output<typeof ReviewResponseSchema>;
