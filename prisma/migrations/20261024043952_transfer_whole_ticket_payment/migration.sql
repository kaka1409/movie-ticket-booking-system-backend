/*
  Warnings:

  - You are about to drop the column `transfer_snacks` on the `ticket_transfer` table. All the data in the column will be lost.
  - You are about to drop the `ticket_transfer_seat` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `amount` to the `ticket_transfer` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ticket_transfer_seat" DROP CONSTRAINT "ticket_transfer_seat_seat_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket_transfer_seat" DROP CONSTRAINT "ticket_transfer_seat_transfer_id_fkey";

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "transfer_id" UUID;

-- AlterTable
-- `amount` is added NULLABLE on purpose: a transfer is priced at the booking's
-- total, which the backfill below copies for rows that predate the column.
-- Prisma cannot express that intermediate state, so this file is hand-edited.
ALTER TABLE "ticket_transfer" DROP COLUMN "transfer_snacks",
ADD COLUMN     "amount" DECIMAL(12,2),
ADD COLUMN     "payment_expires_at" TIMESTAMPTZ;

UPDATE "ticket_transfer" t
SET "amount" = b."total_price"
FROM "ticket" tk
JOIN "booking" b ON b."id" = tk."booking_id"
WHERE tk."id" = t."ticket_id";

ALTER TABLE "ticket_transfer" ALTER COLUMN "amount" SET NOT NULL;

-- DropTable
DROP TABLE "ticket_transfer_seat";

-- CreateIndex
CREATE INDEX "payment_transfer_id_status_idx" ON "payment"("transfer_id", "status");

-- CreateIndex
CREATE INDEX "ticket_transfer_status_payment_expires_at_idx" ON "ticket_transfer"("status", "payment_expires_at");

-- Partial unique index (Prisma cannot express a WHERE clause): a ticket may have
-- at most one offer that still owns its future - `pending` (waiting for the
-- recipient to accept) or `awaiting_payment` (accepted, waiting for the money).
-- `expired` / `cancelled` / `declined` / `accepted` rows are history and may pile up.
DROP INDEX "ticket_transfer_one_pending_per_ticket";

-- CreateIndex
CREATE UNIQUE INDEX "ticket_transfer_one_open_per_ticket" ON "ticket_transfer"("ticket_id") WHERE "status" IN ('pending', 'awaiting_payment');

-- Partial unique index (hand-written): one live payment intent per transfer. The
-- booking-level equivalent (`payment_one_pending_intent_per_booking`) is scoped to
-- `kind = 'booking'`, so transfer intents never collide with it.
-- CreateIndex
CREATE UNIQUE INDEX "payment_one_pending_transfer_intent" ON "payment"("transfer_id") WHERE "kind" = 'transfer' AND "status" = 'pending' AND "transaction_ref" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "ticket_transfer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
