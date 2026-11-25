-- Settlement identity: which payment actually flipped the booking/deal.
-- Written atomically by the same conditional update that settles, so a late
-- duplicate charge can never be mistaken for the settler.

-- AlterTable
ALTER TABLE "booking" ADD COLUMN "settled_payment_id" UUID;
ALTER TABLE "ticket_transfer" ADD COLUMN "settled_payment_id" UUID;
ALTER TABLE "refund" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "refund" ADD COLUMN "claim_token" UUID;

-- CreateIndex
CREATE INDEX "booking_settled_payment_id_idx" ON "booking"("settled_payment_id");
CREATE INDEX "ticket_transfer_settled_payment_id_idx" ON "ticket_transfer"("settled_payment_id");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_settled_payment_id_fkey" FOREIGN KEY ("settled_payment_id") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ticket_transfer" ADD CONSTRAINT "ticket_transfer_settled_payment_id_fkey" FOREIGN KEY ("settled_payment_id") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill — ONLY where the winner is provable. The settler is always a
-- successful capture, and the settle write only ever matches `pending` /
-- `awaiting_payment` once, so when an order has EXACTLY ONE successful
-- payment that payment must be the settler. With two or more successes the
-- historical winner cannot be reconstructed: capture order and settle-commit
-- order can differ under concurrent transactions, so timestamp order is not
-- proof. Those rows deliberately stay NULL — the runtime settlement lookups
-- fail closed on them and surface an operational error for manual
-- reconciliation instead of refunding an arbitrary payment.
UPDATE "booking" b
SET "settled_payment_id" = p."id"
FROM "payment" p
WHERE p."booking_id" = b."id"
  AND p."kind" = 'booking'
  AND p."status" = 'success'
  AND b."status" = 'paid'
  AND b."settled_payment_id" IS NULL
  AND (
    SELECT COUNT(*)
    FROM "payment" p2
    WHERE p2."booking_id" = b."id"
      AND p2."kind" = 'booking'
      AND p2."status" = 'success'
  ) = 1;

UPDATE "ticket_transfer" t
SET "settled_payment_id" = p."id"
FROM "payment" p
WHERE p."transfer_id" = t."id"
  AND p."kind" = 'transfer'
  AND p."status" = 'success'
  AND t."status" = 'accepted'
  AND t."settled_payment_id" IS NULL
  AND (
    SELECT COUNT(*)
    FROM "payment" p2
    WHERE p2."transfer_id" = t."id"
      AND p2."kind" = 'transfer'
      AND p2."status" = 'success'
  ) = 1;
