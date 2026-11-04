-- Helpfulness votes on reviews. One row per (review, user): switching sides
-- rewrites `value`, clicking the active side deletes the row. The tallies
-- live on `review` because Prisma cannot ORDER BY an aggregate (the `helpful`
-- sort) and because the list read must stay one query; they are recomputed
-- from `review_vote` inside the vote transaction, never incremented by a delta.

-- CreateEnum
CREATE TYPE "review_vote_value" AS ENUM ('up', 'down');

-- AlterTable
ALTER TABLE "review"
ADD COLUMN     "upvote_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "downvote_count" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "review_vote" (
    "review_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "value" "review_vote_value" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_vote_pkey" PRIMARY KEY ("review_id","user_id")
);

-- CreateIndex
CREATE INDEX "review_vote_user_id_idx" ON "review_vote"("user_id");

-- CreateIndex
CREATE INDEX "review_movie_id_upvote_count_idx" ON "review"("movie_id", "upvote_count" DESC);

-- AddForeignKey
ALTER TABLE "review_vote" ADD CONSTRAINT "review_vote_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_vote" ADD CONSTRAINT "review_vote_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Raw CHECK (Prisma does not model checks): a tally can never go negative.
ALTER TABLE "review"
ADD CONSTRAINT "review_vote_counts_nonneg" CHECK ("upvote_count" >= 0 AND "downvote_count" >= 0);
