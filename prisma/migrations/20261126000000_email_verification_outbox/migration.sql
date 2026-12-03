-- Email verification hard gate + durable e-ticket outbox.
--
-- `user.email_verified_at`: NULL = unverified. Existing accounts are
-- backfilled to `created_at` at the bottom of this file so the login gate
-- does not lock them out. New registrations stay NULL until the emailed
-- link is consumed.
--
-- `email_token`: single-use, purpose-scoped proof of mailbox ownership.
-- Only `token_hash` (sha256 of the raw token) is stored — the raw value
-- exists solely inside the emailed link.
--
-- `email_message`: durable outbox for async mail (booking e-tickets),
-- same claim/fence shape as `refund` (`claim_token` UUID fencing,
-- `attempts` counted at claim time, stale `updated_at` on PROCESSING is
-- the crash-recovery lease).

-- CreateEnum
CREATE TYPE "EmailTokenPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- CreateEnum
CREATE TYPE "EmailMessageStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED');

-- AlterTable
ALTER TABLE "user" ADD COLUMN "email_verified_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "email_token" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "EmailTokenPurpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_message" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "booking_id" UUID,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "EmailMessageStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claim_token" UUID,
    "provider_message_id" TEXT,
    "failure_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,

    CONSTRAINT "email_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_token_token_hash_key" ON "email_token"("token_hash");
CREATE INDEX "email_token_user_id_purpose_idx" ON "email_token"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "email_message_status_created_at_idx" ON "email_message"("status", "created_at");
CREATE INDEX "email_message_user_id_idx" ON "email_message"("user_id");

-- AddForeignKey
ALTER TABLE "email_token" ADD CONSTRAINT "email_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "email_message" ADD CONSTRAINT "email_message_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "email_message" ADD CONSTRAINT "email_message_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: every account that predates the verification gate counts as
-- verified, so the login check cannot lock existing users out.
UPDATE "user" SET "email_verified_at" = "created_at" WHERE "email_verified_at" IS NULL;
