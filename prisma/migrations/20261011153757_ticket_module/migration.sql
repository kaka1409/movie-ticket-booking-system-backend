/*
  Warnings:

  - You are about to drop the column `checked_in_at` on the `booking` table. All the data in the column will be lost.
  - You are about to drop the column `booking_id` on the `ticket_transfer` table. All the data in the column will be lost.
  - Added the required column `ticket_id` to the `ticket_transfer` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ticket_transfer" DROP CONSTRAINT "ticket_transfer_booking_id_fkey";

-- DropIndex
DROP INDEX "payment_booking_id_key";

-- AlterTable
ALTER TABLE "booking" DROP COLUMN "checked_in_at";

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'booking';

-- AlterTable
ALTER TABLE "refund" ADD COLUMN     "reason" TEXT;

-- AlterTable
ALTER TABLE "ticket_transfer" DROP COLUMN "booking_id",
ADD COLUMN     "ticket_id" UUID NOT NULL;

-- CreateTable
CREATE TABLE "ticket" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "qr_token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,

    CONSTRAINT "ticket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_booking_id_key" ON "ticket"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_qr_token_key" ON "ticket"("qr_token");

-- CreateIndex
CREATE INDEX "ticket_owner_id_status_idx" ON "ticket"("owner_id", "status");

-- CreateIndex
CREATE INDEX "payment_booking_id_status_idx" ON "payment"("booking_id", "status");

-- CreateIndex
CREATE INDEX "ticket_transfer_recipient_id_status_idx" ON "ticket_transfer"("recipient_id", "status");

-- AddForeignKey
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
