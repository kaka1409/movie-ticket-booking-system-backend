-- One rating scale for the whole app: 0–10.
--
-- Before this migration `movie.rating` was a hand-seeded editorial score
-- (0–10) while `review.rating` was a 1–5 star score, so the hero and the
-- reviews block showed two unrelated numbers for the same film.
--
-- After it:
--   * `movie.editorial_rating` keeps the curated score (admin-editable),
--   * `movie.rating` is the EFFECTIVE score: the live-review average while any
--     review exists, otherwise the editorial score,
--   * `review.rating` moves to 1–10 (×2 keeps the distribution and the order).

-- AlterTable: editorial score split out of the effective score
ALTER TABLE "movie" ADD COLUMN "editorial_rating" DECIMAL(3,1) NOT NULL DEFAULT 0;

-- Data: every existing `rating` came from the seed, i.e. it IS the editorial score
UPDATE "movie" SET "editorial_rating" = "rating";

-- Constraint: same range as the effective score (raw CHECK, mirroring movie_rating_range)
ALTER TABLE "movie" ADD CONSTRAINT "movie_editorial_rating_range"
  CHECK ("editorial_rating" BETWEEN 0 AND 10);

-- Review scale 1–5 → 1–10. The CHECK has to go first: 5 × 2 = 10 > 5.
ALTER TABLE "review" DROP CONSTRAINT "review_rating_range";
UPDATE "review" SET "rating" = "rating" * 2;
ALTER TABLE "review" ADD CONSTRAINT "review_rating_range"
  CHECK ("rating" BETWEEN 1 AND 10);

-- Data: effective score = live-review average, editorial score when there is none
UPDATE "movie" m SET "rating" = COALESCE(
  (
    SELECT ROUND(AVG(r."rating"), 1)
    FROM "review" r
    WHERE r."movie_id" = m."id" AND r."deleted_at" IS NULL
  ),
  m."editorial_rating"
);
