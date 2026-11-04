import type { ReviewVoteValue } from 'src/generated/prisma/client';

/**
 * Answer of `PUT`/`DELETE /reviews/:reviewId/vote`: the caller's end state plus
 * the tallies recomputed in the same transaction, so the client never has to
 * guess the delta it just applied.
 */
export interface ReviewVoteState {
  reviewId: string;
  upvoteCount: number;
  downvoteCount: number;
  myVote: ReviewVoteValue | null;
}
