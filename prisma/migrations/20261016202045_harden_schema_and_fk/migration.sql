-- Schema hardening + FK backfill.
-- `migrate dev` cannot auto-generate this: it would ADD the required
-- `showtime.format_id` with no default (fails on existing rows) and DROP the
-- `movie.age_rating` / `showtime.format` string columns before copying their
-- values into the new FK columns. Both are done by hand below.

-- ─── Drop redundant / dead indexes ───────────────────────────────────────
DROP INDEX "refresh_token_token_idx";
DROP INDEX "seat_reservation_expires_at_idx";

-- ─── Money precision: unbounded numeric → numeric(12,2) ──────────────────
ALTER TABLE "booking" ALTER COLUMN "total_price" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "booking_seat" ALTER COLUMN "price" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "combo" ALTER COLUMN "price" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "food_item" ALTER COLUMN "price" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "payment" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "refund" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2);
ALTER TABLE "seat_type" ALTER COLUMN "base_price" SET DATA TYPE DECIMAL(12,2);
-- A 10.0 rating needs 3 integer digits.
ALTER TABLE "movie" ALTER COLUMN "rating" SET DATA TYPE DECIMAL(3,1);

-- ─── Notification.meta → jsonb (preserves any existing JSON text) ─────────
ALTER TABLE "notification" ALTER COLUMN "meta" SET DATA TYPE JSONB USING "meta"::jsonb;

-- ─── Movie.age_rating (string) → age_rating_id (FK) ──────────────────────
-- Seed the catalog idempotently, then backfill by name.
INSERT INTO "age_rating" ("id", "name", "is_active", "sort_order") VALUES
  (gen_random_uuid(), 'P',     true, 0),
  (gen_random_uuid(), 'PG-13', true, 1),
  (gen_random_uuid(), 'R',     true, 2),
  (gen_random_uuid(), 'NC-17', true, 3)
ON CONFLICT ("name") DO NOTHING;

ALTER TABLE "movie" ADD COLUMN "age_rating_id" UUID;
UPDATE "movie" m
  SET "age_rating_id" = ar."id"
  FROM "age_rating" ar
  WHERE ar."name" = m."age_rating";
ALTER TABLE "movie" DROP COLUMN "age_rating";

-- ─── Showtime.format (string, default 2D) → format_id (FK) ───────────────
INSERT INTO "format" ("id", "name", "is_active", "sort_order") VALUES
  (gen_random_uuid(), '2D',   true, 0),
  (gen_random_uuid(), 'IMAX', true, 1),
  (gen_random_uuid(), '4DX',  true, 2)
ON CONFLICT ("name") DO NOTHING;

ALTER TABLE "showtime" ADD COLUMN "format_id" UUID;
UPDATE "showtime" s
  SET "format_id" = f."id"
  FROM "format" f
  WHERE f."name" = s."format";
-- Safety net for any unexpected value: fall back to the previous 2D default.
UPDATE "showtime"
  SET "format_id" = (SELECT "id" FROM "format" WHERE "name" = '2D')
  WHERE "format_id" IS NULL;
ALTER TABLE "showtime" ALTER COLUMN "format_id" SET NOT NULL;
ALTER TABLE "showtime" DROP COLUMN "format";

-- ─── SeatReservation: booking_id required, drop dead expires_at ──────────
-- Orphan rows (booking_id null) are unreachable by the expiry cron and only
-- block seats forever — delete them before enforcing NOT NULL.
DELETE FROM "seat_reservation" WHERE "booking_id" IS NULL;
ALTER TABLE "seat_reservation" ALTER COLUMN "booking_id" SET NOT NULL;
ALTER TABLE "seat_reservation" DROP COLUMN "expires_at";

-- ─── Foreign keys ────────────────────────────────────────────────────────
ALTER TABLE "movie" ADD CONSTRAINT "movie_age_rating_id_fkey" FOREIGN KEY ("age_rating_id") REFERENCES "age_rating"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "showtime" ADD CONSTRAINT "showtime_format_id_fkey" FOREIGN KEY ("format_id") REFERENCES "format"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Indexes ─────────────────────────────────────────────────────────────
CREATE INDEX "booking_combo_combo_id_idx" ON "booking_combo"("combo_id");
CREATE INDEX "booking_food_food_item_id_idx" ON "booking_food"("food_item_id");
CREATE INDEX "booking_seat_seat_id_idx" ON "booking_seat"("seat_id");
CREATE INDEX "movie_age_rating_id_idx" ON "movie"("age_rating_id");
CREATE INDEX "movie_status_release_date_idx" ON "movie"("status", "release_date");
CREATE INDEX "movie_is_featured_idx" ON "movie"("is_featured");
CREATE INDEX "movie_cast_cast_id_idx" ON "movie_cast"("cast_id");
CREATE INDEX "movie_genre_genre_id_idx" ON "movie_genre"("genre_id");
CREATE INDEX "notification_user_id_idx" ON "notification"("user_id");
CREATE INDEX "room_cinema_id_idx" ON "room"("cinema_id");
CREATE INDEX "room_seat_config_seat_type_id_idx" ON "room_seat_config"("seat_type_id");
CREATE INDEX "seat_seat_type_id_idx" ON "seat"("seat_type_id");
CREATE INDEX "showtime_room_id_idx" ON "showtime"("room_id");
CREATE INDEX "showtime_format_id_idx" ON "showtime"("format_id");
CREATE INDEX "ticket_transfer_ticket_id_idx" ON "ticket_transfer"("ticket_id");
CREATE INDEX "ticket_transfer_sender_id_idx" ON "ticket_transfer"("sender_id");
CREATE INDEX "wishlist_movie_id_idx" ON "wishlist"("movie_id");
