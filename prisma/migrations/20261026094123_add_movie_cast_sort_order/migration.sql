-- Admin cast management: explicit display order inside a movie.
-- Existing rows keep their (insertion-driven) current position at 0.

ALTER TABLE "movie_cast" ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;
