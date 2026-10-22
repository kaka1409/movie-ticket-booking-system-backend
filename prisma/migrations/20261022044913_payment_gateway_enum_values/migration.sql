-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentFailReason" ADD VALUE 'user_cancelled';
ALTER TYPE "PaymentFailReason" ADD VALUE 'gateway_error';

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'expired';

-- AlterEnum
ALTER TYPE "RefundReason" ADD VALUE 'payment_after_expiry';
