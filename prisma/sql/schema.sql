-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "MovieStatus" AS ENUM ('now_showing', 'coming_soon', 'ended');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('pending', 'paid', 'expired', 'cancelled');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('vnpay', 'momo', 'simulated');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'success', 'failed', 'expired');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('booking', 'modification_topup', 'modification_refund', 'transfer');

-- CreateEnum
CREATE TYPE "PaymentFailReason" AS ENUM ('payment_declined', 'insufficient_funds', 'network_error', 'expired_card', 'user_cancelled', 'gateway_error');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('pending', 'processing', 'succeeded', 'failed');

-- CreateEnum
CREATE TYPE "RefundReason" AS ENUM ('user_cancelled', 'modification_downgrade', 'payment_after_expiry', 'duplicate_payment', 'transfer_settlement', 'admin_cancelled');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('active', 'used', 'expired', 'cancelled', 'refunded');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('pending', 'awaiting_payment', 'accepted', 'declined', 'cancelled', 'expired');

-- CreateEnum
CREATE TYPE "IdempotencyStatus" AS ENUM ('in_progress', 'completed');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('active', 'banned');

-- CreateEnum
CREATE TYPE "review_vote_value" AS ENUM ('up', 'down');

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "fullname" TEXT NOT NULL,
    "phone" TEXT,
    "dob" DATE,
    "avatar_url" TEXT,
    "avatar_public_id" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "user_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_token" (
    "id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "synopsis" TEXT,
    "director" TEXT,
    "language" TEXT,
    "duration" INTEGER,
    "release_date" DATE,
    "age_rating_id" UUID,
    "poster_url" TEXT,
    "trailer_url" TEXT,
    "rating" DECIMAL(3,1),
    "status" "MovieStatus" NOT NULL DEFAULT 'coming_soon',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "featured_label" TEXT,
    "featured_description" TEXT,
    "featured_from" DATE,
    "featured_to" DATE,
    "featured_order" INTEGER,
    "synopsis_vi" TEXT,
    "featured_label_vi" TEXT,
    "featured_description_vi" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_research_candidate" (
    "id" UUID NOT NULL,
    "tmdb_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "original_title" TEXT,
    "synopsis" TEXT,
    "synopsis_vi" TEXT,
    "director" TEXT,
    "language" TEXT,
    "duration" INTEGER,
    "release_date" DATE,
    "poster_url" TEXT,
    "trailer_url" TEXT,
    "genres" JSONB NOT NULL DEFAULT '[]',
    "markets" JSONB NOT NULL DEFAULT '[]',
    "source_url" TEXT NOT NULL,
    "ai_reason" TEXT,
    "ai_confidence" INTEGER,
    "ai_model" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "imported_movie_id" UUID,
    "discovered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "movie_research_candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_research_run" (
    "id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "discovered" INTEGER NOT NULL DEFAULT 0,
    "enriched" INTEGER NOT NULL DEFAULT 0,
    "processed" INTEGER NOT NULL DEFAULT 0,
    "model" TEXT,
    "error" TEXT,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ,

    CONSTRAINT "movie_research_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "genre" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_vi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "genre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_genre" (
    "movie_id" UUID NOT NULL,
    "genre_id" UUID NOT NULL,

    CONSTRAINT "movie_genre_pkey" PRIMARY KEY ("movie_id","genre_id")
);

-- CreateTable
CREATE TABLE "format" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_vi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "format_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "age_rating" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_vi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "age_rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cast_member" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "image_url" TEXT,

    CONSTRAINT "cast_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_cast" (
    "movie_id" UUID NOT NULL,
    "cast_id" UUID NOT NULL,
    "role_name" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "movie_cast_pkey" PRIMARY KEY ("movie_id","cast_id")
);

-- CreateTable
CREATE TABLE "cinema" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "badge" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cinema_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room" (
    "id" UUID NOT NULL,
    "cinema_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_vi" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_type" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "base_price" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seat_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "seat_type_id" UUID NOT NULL,
    "row_label" TEXT NOT NULL,
    "seat_number" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room_seat_config" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "row_label" TEXT NOT NULL,
    "segment_start" INTEGER NOT NULL,
    "segment_end" INTEGER NOT NULL,
    "seat_type_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_seat_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "showtime" (
    "id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "start_time" TIME NOT NULL,
    "end_time" TIME NOT NULL,
    "format_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "showtime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "showtime_id" UUID NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'pending',
    "total_price" DECIMAL(12,2) NOT NULL,
    "contact_name" TEXT,
    "contact_phone" TEXT,
    "contact_email" TEXT,
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_seat" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "booking_seat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_reservation" (
    "id" UUID NOT NULL,
    "showtime_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seat_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combo" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "image" TEXT,
    "tag" TEXT,
    "name_vi" TEXT,
    "description_vi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "combo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_combo" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "combo_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "booking_combo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_item" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "image" TEXT,
    "name_vi" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "food_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_food" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "food_item_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "booking_food_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_method" (
    "id" "PaymentMethod" NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_vi" TEXT,
    "description_en" TEXT NOT NULL,
    "description_vi" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_method_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "transfer_id" UUID,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "reason" "PaymentFailReason",
    "transaction_ref" TEXT,
    "kind" "PaymentKind" NOT NULL DEFAULT 'booking',
    "provider_request_id" TEXT,
    "provider_transaction_id" TEXT,
    "pay_url" TEXT,
    "qr_payload" TEXT,
    "deeplink" TEXT,
    "expires_at" TIMESTAMPTZ,
    "ipn_received_at" TIMESTAMPTZ,
    "paid_at" TIMESTAMPTZ,
    "raw_ipn" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_transfer" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'pending',
    "payment_expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "qr_token" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'active',
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,
    "reminder_sent_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_modification" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "from_showtime_id" UUID,
    "to_showtime_id" UUID,
    "from_seat_ids" TEXT[],
    "to_seat_ids" TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_modification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'pending',
    "reason" "RefundReason",
    "provider_request_id" TEXT,
    "provider_refund_id" TEXT,
    "raw_payload" JSONB,
    "completed_at" TIMESTAMPTZ,
    "failure_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_key" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "route" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "status" "IdempotencyStatus" NOT NULL DEFAULT 'in_progress',
    "response_body" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "idempotency_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "deleted_at" TIMESTAMPTZ,
    "upvote_count" INTEGER NOT NULL DEFAULT 0,
    "downvote_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_vote" (
    "review_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "value" "review_vote_value" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_vote_pkey" PRIMARY KEY ("review_id","user_id")
);

-- CreateTable
CREATE TABLE "wishlist" (
    "user_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlist_pkey" PRIMARY KEY ("user_id","movie_id")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "meta" JSONB,
    "type" TEXT NOT NULL,
    "code" TEXT,
    "params" JSONB,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "href" TEXT,
    "action_label" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_token_token_key" ON "refresh_token"("token");

-- CreateIndex
CREATE INDEX "refresh_token_user_id_idx" ON "refresh_token"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "movie_slug_key" ON "movie"("slug");

-- CreateIndex
CREATE INDEX "movie_age_rating_id_idx" ON "movie"("age_rating_id");

-- CreateIndex
CREATE INDEX "movie_status_release_date_idx" ON "movie"("status", "release_date");

-- CreateIndex
CREATE INDEX "movie_is_featured_idx" ON "movie"("is_featured");

-- CreateIndex
CREATE UNIQUE INDEX "movie_research_candidate_tmdb_id_key" ON "movie_research_candidate"("tmdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "movie_research_candidate_imported_movie_id_key" ON "movie_research_candidate"("imported_movie_id");

-- CreateIndex
CREATE INDEX "movie_research_candidate_status_release_date_idx" ON "movie_research_candidate"("status", "release_date");

-- CreateIndex
CREATE INDEX "movie_research_run_started_at_idx" ON "movie_research_run"("started_at");

-- CreateIndex
CREATE UNIQUE INDEX "genre_name_key" ON "genre"("name");

-- CreateIndex
CREATE INDEX "movie_genre_genre_id_idx" ON "movie_genre"("genre_id");

-- CreateIndex
CREATE UNIQUE INDEX "format_name_key" ON "format"("name");

-- CreateIndex
CREATE UNIQUE INDEX "age_rating_name_key" ON "age_rating"("name");

-- CreateIndex
CREATE INDEX "movie_cast_cast_id_idx" ON "movie_cast"("cast_id");

-- CreateIndex
CREATE INDEX "room_cinema_id_idx" ON "room"("cinema_id");

-- CreateIndex
CREATE INDEX "seat_seat_type_id_idx" ON "seat"("seat_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "seat_room_id_row_label_seat_number_key" ON "seat"("room_id", "row_label", "seat_number");

-- CreateIndex
CREATE INDEX "room_seat_config_seat_type_id_idx" ON "room_seat_config"("seat_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "room_seat_config_room_id_row_label_segment_start_key" ON "room_seat_config"("room_id", "row_label", "segment_start");

-- CreateIndex
CREATE INDEX "showtime_movie_id_date_idx" ON "showtime"("movie_id", "date");

-- CreateIndex
CREATE INDEX "showtime_room_id_idx" ON "showtime"("room_id");

-- CreateIndex
CREATE INDEX "showtime_format_id_idx" ON "showtime"("format_id");

-- CreateIndex
CREATE INDEX "booking_user_id_showtime_id_idx" ON "booking"("user_id", "showtime_id");

-- CreateIndex
CREATE INDEX "booking_status_expires_at_idx" ON "booking"("status", "expires_at");

-- CreateIndex
CREATE INDEX "booking_seat_seat_id_idx" ON "booking_seat"("seat_id");

-- CreateIndex
CREATE UNIQUE INDEX "booking_seat_booking_id_seat_id_key" ON "booking_seat"("booking_id", "seat_id");

-- CreateIndex
CREATE INDEX "seat_reservation_user_id_showtime_id_idx" ON "seat_reservation"("user_id", "showtime_id");

-- CreateIndex
CREATE INDEX "seat_reservation_booking_id_idx" ON "seat_reservation"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "seat_reservation_showtime_id_seat_id_key" ON "seat_reservation"("showtime_id", "seat_id");

-- CreateIndex
CREATE INDEX "booking_combo_combo_id_idx" ON "booking_combo"("combo_id");

-- CreateIndex
CREATE UNIQUE INDEX "booking_combo_booking_id_combo_id_key" ON "booking_combo"("booking_id", "combo_id");

-- CreateIndex
CREATE INDEX "booking_food_food_item_id_idx" ON "booking_food"("food_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "booking_food_booking_id_food_item_id_key" ON "booking_food"("booking_id", "food_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transaction_ref_key" ON "payment"("transaction_ref");

-- CreateIndex
CREATE INDEX "payment_booking_id_status_idx" ON "payment"("booking_id", "status");

-- CreateIndex
CREATE INDEX "payment_status_expires_at_idx" ON "payment"("status", "expires_at");

-- CreateIndex
CREATE INDEX "payment_transfer_id_status_idx" ON "payment"("transfer_id", "status");

-- CreateIndex
CREATE INDEX "payment_method_idx" ON "payment"("method");

-- CreateIndex
CREATE INDEX "ticket_transfer_recipient_id_status_idx" ON "ticket_transfer"("recipient_id", "status");

-- CreateIndex
CREATE INDEX "ticket_transfer_ticket_id_idx" ON "ticket_transfer"("ticket_id");

-- CreateIndex
CREATE INDEX "ticket_transfer_sender_id_idx" ON "ticket_transfer"("sender_id");

-- CreateIndex
CREATE INDEX "ticket_transfer_status_payment_expires_at_idx" ON "ticket_transfer"("status", "payment_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_booking_id_key" ON "ticket"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_qr_token_key" ON "ticket"("qr_token");

-- CreateIndex
CREATE INDEX "ticket_owner_id_status_idx" ON "ticket"("owner_id", "status");

-- CreateIndex
CREATE INDEX "ticket_modification_from_showtime_id_idx" ON "ticket_modification"("from_showtime_id");

-- CreateIndex
CREATE INDEX "ticket_modification_to_showtime_id_idx" ON "ticket_modification"("to_showtime_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_modification_ticket_id_key" ON "ticket_modification"("ticket_id");

-- CreateIndex
CREATE INDEX "refund_payment_id_idx" ON "refund"("payment_id");

-- CreateIndex
CREATE INDEX "refund_status_idx" ON "refund"("status");

-- CreateIndex
CREATE INDEX "idempotency_key_expires_at_idx" ON "idempotency_key"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_key_user_id_route_key_key" ON "idempotency_key"("user_id", "route", "key");

-- CreateIndex
CREATE INDEX "review_movie_id_idx" ON "review"("movie_id");

-- CreateIndex
CREATE INDEX "review_movie_id_upvote_count_idx" ON "review"("movie_id", "upvote_count" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "review_user_id_movie_id_key" ON "review"("user_id", "movie_id");

-- CreateIndex
CREATE INDEX "review_vote_user_id_idx" ON "review_vote"("user_id");

-- CreateIndex
CREATE INDEX "wishlist_movie_id_idx" ON "wishlist"("movie_id");

-- CreateIndex
CREATE INDEX "notification_user_id_idx" ON "notification"("user_id");

-- AddForeignKey
ALTER TABLE "refresh_token" ADD CONSTRAINT "refresh_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie" ADD CONSTRAINT "movie_age_rating_id_fkey" FOREIGN KEY ("age_rating_id") REFERENCES "age_rating"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_research_candidate" ADD CONSTRAINT "movie_research_candidate_imported_movie_id_fkey" FOREIGN KEY ("imported_movie_id") REFERENCES "movie"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genre" ADD CONSTRAINT "movie_genre_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genre" ADD CONSTRAINT "movie_genre_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_cast" ADD CONSTRAINT "movie_cast_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_cast" ADD CONSTRAINT "movie_cast_cast_id_fkey" FOREIGN KEY ("cast_id") REFERENCES "cast_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room" ADD CONSTRAINT "room_cinema_id_fkey" FOREIGN KEY ("cinema_id") REFERENCES "cinema"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat" ADD CONSTRAINT "seat_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat" ADD CONSTRAINT "seat_seat_type_id_fkey" FOREIGN KEY ("seat_type_id") REFERENCES "seat_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_seat_config" ADD CONSTRAINT "room_seat_config_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_seat_config" ADD CONSTRAINT "room_seat_config_seat_type_id_fkey" FOREIGN KEY ("seat_type_id") REFERENCES "seat_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "showtime" ADD CONSTRAINT "showtime_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "showtime" ADD CONSTRAINT "showtime_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "showtime" ADD CONSTRAINT "showtime_format_id_fkey" FOREIGN KEY ("format_id") REFERENCES "format"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_showtime_id_fkey" FOREIGN KEY ("showtime_id") REFERENCES "showtime"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_seat" ADD CONSTRAINT "booking_seat_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_seat" ADD CONSTRAINT "booking_seat_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_showtime_id_fkey" FOREIGN KEY ("showtime_id") REFERENCES "showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_combo" ADD CONSTRAINT "booking_combo_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_combo" ADD CONSTRAINT "booking_combo_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "combo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_food" ADD CONSTRAINT "booking_food_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_food" ADD CONSTRAINT "booking_food_food_item_id_fkey" FOREIGN KEY ("food_item_id") REFERENCES "food_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "ticket_transfer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_method_fkey" FOREIGN KEY ("method") REFERENCES "payment_method"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_from_showtime_id_fkey" FOREIGN KEY ("from_showtime_id") REFERENCES "showtime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_to_showtime_id_fkey" FOREIGN KEY ("to_showtime_id") REFERENCES "showtime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_key" ADD CONSTRAINT "idempotency_key_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_vote" ADD CONSTRAINT "review_vote_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_vote" ADD CONSTRAINT "review_vote_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ============================================================================
-- Raw DDL that Prisma cannot model. `prisma migrate diff` does not emit it, so
-- this section is maintained by hand: re-append it after regenerating the file
-- above and keep it in sync with the migrations. Verified against the live
-- database on 2026-11-19.

-- gist support for uuid equality, required by the EXCLUDE below.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- `movie.rating` is nullable: NULL means "no live review yet" and passes CHECK.
ALTER TABLE "review"        ADD CONSTRAINT "review_rating_range"         CHECK ("rating" BETWEEN 1 AND 10);
ALTER TABLE "movie"         ADD CONSTRAINT "movie_rating_range"          CHECK ("rating" BETWEEN 0 AND 10);
ALTER TABLE "review"        ADD CONSTRAINT "review_vote_counts_nonneg"   CHECK ("upvote_count" >= 0 AND "downvote_count" >= 0);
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

-- One open transfer per ticket: pending (waiting for the recipient) and
-- awaiting_payment (accepted, waiting for the money) both own the ticket's
-- future, so the create path pre-checks and this partial unique index is the
-- real arbiter (a lost race surfaces as P2002).
CREATE UNIQUE INDEX "ticket_transfer_one_open_per_ticket"
  ON "ticket_transfer" ("ticket_id")
  WHERE status IN ('pending', 'awaiting_payment');

-- One live payment intent per booking: only a pending row that carries a
-- provider order id counts, so the plain attempt created with the booking is
-- exempt. Two concurrent intent creates cannot both land.
CREATE UNIQUE INDEX "payment_one_pending_intent_per_booking"
  ON "payment" ("booking_id")
  WHERE kind = 'booking' AND status = 'pending' AND transaction_ref IS NOT NULL;

-- One live payment intent per accepted transfer: scoped to kind='transfer' so
-- the booking-level index above never collides with it.
CREATE UNIQUE INDEX "payment_one_pending_transfer_intent"
  ON "payment" ("transfer_id")
  WHERE kind = 'transfer' AND status = 'pending' AND transaction_ref IS NOT NULL;

-- Moderation: the public read and the rating aggregate only ever see live rows.
CREATE INDEX "review_deleted_at_live_idx"
  ON "review" ("deleted_at")
  WHERE "deleted_at" IS NULL;
