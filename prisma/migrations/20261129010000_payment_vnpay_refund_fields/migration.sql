-- VNPay refund handles. The refund API requires the gateway transaction
-- number AND its creation timestamp (yyyyMMddHHmmss, GMT+7); neither can be
-- derived later, so both are persisted from the IPN at settle time. NULL for
-- every non-VNPay payment and for rows settled before this column existed —
-- those refunds stay un-sendable, same as before.

-- AlterTable
ALTER TABLE "payment" ADD COLUMN "vnp_transaction_no" TEXT;
ALTER TABLE "payment" ADD COLUMN "vnp_transaction_date" TEXT;
