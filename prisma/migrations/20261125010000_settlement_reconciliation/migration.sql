-- Durable reconciliation record for a settled transfer whose sender refund
-- target cannot be proven (ambiguous legacy settlement identity). Created in
-- the same transaction as the settlement; `transfer_id` UNIQUE makes a
-- replayed IPN unable to duplicate it. `resolved` rows are kept as audit
-- history — resolution is an operator action, never a delete.

-- CreateEnum
CREATE TYPE "settlement_reconciliation_status" AS ENUM ('pending', 'resolved');

-- CreateTable
CREATE TABLE "settlement_reconciliation" (
    "id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "settlement_reconciliation_status" NOT NULL DEFAULT 'pending',
    "resolution_note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ,

    CONSTRAINT "settlement_reconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "settlement_reconciliation_transfer_id_key" ON "settlement_reconciliation"("transfer_id");
CREATE INDEX "settlement_reconciliation_status_created_at_idx" ON "settlement_reconciliation"("status", "created_at");

-- AddForeignKey
ALTER TABLE "settlement_reconciliation" ADD CONSTRAINT "settlement_reconciliation_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "ticket_transfer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "settlement_reconciliation" ADD CONSTRAINT "settlement_reconciliation_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "settlement_reconciliation" ADD CONSTRAINT "settlement_reconciliation_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
