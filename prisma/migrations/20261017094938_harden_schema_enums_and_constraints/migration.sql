-- Group B — schema hardening: native enums, onDelete policy, price
-- snapshots, refund 1:N, normalized transfer seats, updated_at timestamps,
-- and DB-level CHECK / EXCLUDE constraints (not expressible in Prisma PSL).

-- ─── Enums ─────────────────────────────────────────────────────────────────

CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "MovieStatus" AS ENUM ('now_showing', 'coming_soon', 'ended');
CREATE TYPE "BookingStatus" AS ENUM ('pending', 'paid', 'expired', 'cancelled');
CREATE TYPE "PaymentMethod" AS ENUM ('vnpay', 'momo');
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'success', 'failed');
CREATE TYPE "PaymentKind" AS ENUM ('booking', 'modification_topup', 'modification_refund');
CREATE TYPE "PaymentFailReason" AS ENUM ('payment_declined', 'insufficient_funds', 'network_error', 'expired_card');
CREATE TYPE "RefundStatus" AS ENUM ('pending', 'processing', 'succeeded', 'failed');
CREATE TYPE "RefundReason" AS ENUM ('user_cancelled', 'modification_downgrade');
CREATE TYPE "TicketStatus" AS ENUM ('active', 'used', 'cancelled', 'refunded');
CREATE TYPE "TransferStatus" AS ENUM ('pending', 'accepted', 'declined', 'cancelled');

-- ─── String → enum columns (cast via the enum type; existing values match) ──

ALTER TABLE "user"
  ALTER COLUMN "role" DROP DEFAULT,
  ALTER COLUMN "role" TYPE "UserRole" USING ("role"::"UserRole"),
  ALTER COLUMN "role" SET DEFAULT 'USER';

ALTER TABLE "movie"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "MovieStatus" USING ("status"::"MovieStatus"),
  ALTER COLUMN "status" SET DEFAULT 'coming_soon';

ALTER TABLE "booking"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "BookingStatus" USING ("status"::"BookingStatus"),
  ALTER COLUMN "status" SET DEFAULT 'pending';

ALTER TABLE "payment"
  ALTER COLUMN "method" TYPE "PaymentMethod" USING ("method"::"PaymentMethod"),
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "PaymentStatus" USING ("status"::"PaymentStatus"),
  ALTER COLUMN "status" SET DEFAULT 'pending',
  ALTER COLUMN "reason" TYPE "PaymentFailReason" USING ("reason"::"PaymentFailReason"),
  ALTER COLUMN "kind" DROP DEFAULT,
  ALTER COLUMN "kind" TYPE "PaymentKind" USING ("kind"::"PaymentKind"),
  ALTER COLUMN "kind" SET DEFAULT 'booking';

ALTER TABLE "refund"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "RefundStatus" USING ("status"::"RefundStatus"),
  ALTER COLUMN "status" SET DEFAULT 'pending',
  ALTER COLUMN "reason" TYPE "RefundReason" USING ("reason"::"RefundReason");

ALTER TABLE "ticket"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "TicketStatus" USING ("status"::"TicketStatus"),
  ALTER COLUMN "status" SET DEFAULT 'active';

ALTER TABLE "ticket_transfer"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "TransferStatus" USING ("status"::"TransferStatus"),
  ALTER COLUMN "status" SET DEFAULT 'pending';

-- ─── updated_at timestamps (mutable content / lifecycle tables) ────────────
-- Immutable history rows (booking_seat/combo/food, seat_reservation, wishlist,
-- refresh_token) intentionally stay created_at-only.

ALTER TABLE "cinema"           ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "combo"            ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "food_item"        ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "genre"            ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "payment"          ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "refund"           ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "review"           ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "room"             ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "room_seat_config" ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "seat"             ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "seat_type"        ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "showtime"         ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ticket"           ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ticket_transfer"  ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ─── Price snapshot on booking combo/food (fixes live-price drift) ─────────
-- Backfill from the current catalog so historical rows stay consistent.

ALTER TABLE "booking_combo" ADD COLUMN "price" DECIMAL(12,2);
UPDATE "booking_combo" bc SET "price" = c."price" FROM "combo" c WHERE c."id" = bc."combo_id";
ALTER TABLE "booking_combo" ALTER COLUMN "price" SET NOT NULL;

ALTER TABLE "booking_food" ADD COLUMN "price" DECIMAL(12,2);
UPDATE "booking_food" bf SET "price" = f."price" FROM "food_item" f WHERE f."id" = bf."food_item_id";
ALTER TABLE "booking_food" ALTER COLUMN "price" SET NOT NULL;

-- ─── Normalize TicketTransfer.transferred_seats → ticket_transfer_seat ─────

CREATE TABLE "ticket_transfer_seat" (
  "transfer_id" UUID NOT NULL,
  "seat_id" UUID NOT NULL,
  CONSTRAINT "ticket_transfer_seat_pkey" PRIMARY KEY ("transfer_id","seat_id")
);

INSERT INTO "ticket_transfer_seat" ("transfer_id","seat_id")
  SELECT "id", unnest("transferred_seats")::uuid FROM "ticket_transfer";

ALTER TABLE "ticket_transfer" DROP COLUMN "transferred_seats";

CREATE INDEX "ticket_transfer_seat_seat_id_idx" ON "ticket_transfer_seat"("seat_id");

ALTER TABLE "ticket_transfer_seat"
  ADD CONSTRAINT "ticket_transfer_seat_transfer_id_fkey"
  FOREIGN KEY ("transfer_id") REFERENCES "ticket_transfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ticket_transfer_seat"
  ADD CONSTRAINT "ticket_transfer_seat_seat_id_fkey"
  FOREIGN KEY ("seat_id") REFERENCES "seat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Refund 1:N (a payment may legitimately be refunded more than once) ────

DROP INDEX "refund_payment_id_key";
CREATE INDEX "refund_payment_id_idx" ON "refund"("payment_id");

-- ─── Re-apply changed foreign keys (onDelete policy) ───────────────────────

ALTER TABLE "movie_genre" DROP CONSTRAINT "movie_genre_movie_id_fkey";
ALTER TABLE "movie_genre" ADD CONSTRAINT "movie_genre_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "movie_cast" DROP CONSTRAINT "movie_cast_movie_id_fkey";
ALTER TABLE "movie_cast" ADD CONSTRAINT "movie_cast_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "movie_cast" DROP CONSTRAINT "movie_cast_cast_id_fkey";
ALTER TABLE "movie_cast" ADD CONSTRAINT "movie_cast_cast_id_fkey" FOREIGN KEY ("cast_id") REFERENCES "cast_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "room" DROP CONSTRAINT "room_cinema_id_fkey";
ALTER TABLE "room" ADD CONSTRAINT "room_cinema_id_fkey" FOREIGN KEY ("cinema_id") REFERENCES "cinema"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "seat" DROP CONSTRAINT "seat_room_id_fkey";
ALTER TABLE "seat" ADD CONSTRAINT "seat_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "room_seat_config" DROP CONSTRAINT "room_seat_config_room_id_fkey";
ALTER TABLE "room_seat_config" ADD CONSTRAINT "room_seat_config_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "seat_reservation" DROP CONSTRAINT "seat_reservation_seat_id_fkey";
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payment" DROP CONSTRAINT "payment_booking_id_fkey";
ALTER TABLE "payment" ADD CONSTRAINT "payment_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ticket_transfer" DROP CONSTRAINT "ticket_transfer_ticket_id_fkey";
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "refund" DROP CONSTRAINT "refund_payment_id_fkey";
ALTER TABLE "refund" ADD CONSTRAINT "refund_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "review" DROP CONSTRAINT "review_user_id_fkey";
ALTER TABLE "review" ADD CONSTRAINT "review_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review" DROP CONSTRAINT "review_movie_id_fkey";
ALTER TABLE "review" ADD CONSTRAINT "review_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wishlist" DROP CONSTRAINT "wishlist_user_id_fkey";
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wishlist" DROP CONSTRAINT "wishlist_movie_id_fkey";
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification" DROP CONSTRAINT "notification_user_id_fkey";
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── DB-level integrity constraints (not expressible in Prisma PSL) ────────

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "review"        ADD CONSTRAINT "review_rating_range"         CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "movie"         ADD CONSTRAINT "movie_rating_range"          CHECK ("rating" BETWEEN 0 AND 10);
ALTER TABLE "booking_combo" ADD CONSTRAINT "booking_combo_quantity_pos"  CHECK ("quantity" >= 1);
ALTER TABLE "booking_food"  ADD CONSTRAINT "booking_food_quantity_pos"   CHECK ("quantity" >= 1);
ALTER TABLE "booking"       ADD CONSTRAINT "booking_total_price_nonneg"  CHECK ("total_price" >= 0);
ALTER TABLE "booking_seat"  ADD CONSTRAINT "booking_seat_price_nonneg"   CHECK ("price" >= 0);
ALTER TABLE "booking_combo" ADD CONSTRAINT "booking_combo_price_nonneg"  CHECK ("price" >= 0);
ALTER TABLE "booking_food"  ADD CONSTRAINT "booking_food_price_nonneg"   CHECK ("price" >= 0);
ALTER TABLE "payment"       ADD CONSTRAINT "payment_amount_nonneg"       CHECK ("amount" >= 0);
ALTER TABLE "refund"        ADD CONSTRAINT "refund_amount_nonneg"        CHECK ("amount" >= 0);
ALTER TABLE "seat_type"     ADD CONSTRAINT "seat_type_base_price_nonneg" CHECK ("base_price" >= 0);
ALTER TABLE "combo"         ADD CONSTRAINT "combo_price_nonneg"          CHECK ("price" >= 0);
ALTER TABLE "food_item"     ADD CONSTRAINT "food_item_price_nonneg"      CHECK ("price" >= 0);

-- No two showtimes may overlap in the same room. Ranges are overnight-aware:
-- a showtime whose end time is not after its start time ends the next day.
ALTER TABLE "showtime" ADD CONSTRAINT "showtime_room_no_overlap"
  EXCLUDE USING gist (
    "room_id" WITH =,
    tsrange(
      ("date" + "start_time")::timestamp,
      ("date" + "end_time" + CASE WHEN "end_time" <= "start_time" THEN interval '1 day' ELSE interval '0 seconds' END)::timestamp
    ) WITH &&
  );
