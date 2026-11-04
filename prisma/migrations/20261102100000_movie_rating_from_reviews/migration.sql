-- `movie.rating` is now purely the crowd's score: the rounded average of the
-- non-deleted reviews, or NULL when the movie has none. The admin-curated
-- `editorial_rating` fallback is gone so no screen can show a score that no
-- review produced.

ALTER TABLE "movie" ALTER COLUMN "rating" DROP DEFAULT;
ALTER TABLE "movie" ALTER COLUMN "rating" DROP NOT NULL;

UPDATE "movie" AS m
SET "rating" = (
  SELECT ROUND(AVG(r."rating"), 1)
  FROM "review" AS r
  WHERE r."movie_id" = m."id" AND r."deleted_at" IS NULL
);

ALTER TABLE "movie" DROP COLUMN "editorial_rating";
