-- CreateEnum
CREATE TYPE "IdempotencyStatus" AS ENUM ('in_progress', 'completed');

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "deeplink" TEXT,
ADD COLUMN     "expires_at" TIMESTAMPTZ,
ADD COLUMN     "ipn_received_at" TIMESTAMPTZ,
ADD COLUMN     "paid_at" TIMESTAMPTZ,
ADD COLUMN     "pay_url" TEXT,
ADD COLUMN     "provider_request_id" TEXT,
ADD COLUMN     "provider_transaction_id" TEXT,
ADD COLUMN     "qr_payload" TEXT,
ADD COLUMN     "raw_ipn" JSONB;

-- AlterTable
ALTER TABLE "refund" ADD COLUMN     "completed_at" TIMESTAMPTZ,
ADD COLUMN     "failure_reason" TEXT,
ADD COLUMN     "provider_refund_id" TEXT,
ADD COLUMN     "provider_request_id" TEXT,
ADD COLUMN     "raw_payload" JSONB;

-- CreateTable
CREATE TABLE "idempotency_key" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "route" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "status" "IdempotencyStatus" NOT NULL DEFAULT 'in_progress',
    "response_code" INTEGER,
    "response_body" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "idempotency_key_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idempotency_key_expires_at_idx" ON "idempotency_key"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_key_user_id_route_key_key" ON "idempotency_key"("user_id", "route", "key");

-- CreateIndex
CREATE INDEX "payment_status_expires_at_idx" ON "payment"("status", "expires_at");

-- CreateIndex
CREATE INDEX "refund_status_idx" ON "refund"("status");

-- AddForeignKey
ALTER TABLE "idempotency_key" ADD CONSTRAINT "idempotency_key_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One live intent per booking. Two concurrent creates both expire the previous
-- attempts and both insert, so the read-then-insert needs a database arbiter.
-- Only a row carrying a provider order id is an intent, so the plain pending
-- row created with the booking stays out of it. Prisma cannot express partial
-- indexes in schema.prisma: a lost race surfaces as P2002, which
-- PaymentIntentService replays as the winner's intent instead of a 409.
CREATE UNIQUE INDEX "payment_one_pending_intent_per_booking"
  ON "payment" ("booking_id")
  WHERE kind = 'booking' AND status = 'pending' AND transaction_ref IS NOT NULL;
