-- Email change: VERIFY_NEW_EMAIL token purpose + the pending address.
--
-- `email_token.purpose` gains VERIFY_NEW_EMAIL: the token proves ownership
-- of the NEW mailbox, and `email_token.new_email` carries the target
-- address the consume step writes onto `user.email`.
--
-- ALTER TYPE ... ADD VALUE cannot run inside a transaction block; Prisma
-- applies each migration file without wrapping it, so this is safe as-is.
-- The new enum member is not referenced by any row written in this file.

-- AlterEnum
ALTER TYPE "EmailTokenPurpose" ADD VALUE 'VERIFY_NEW_EMAIL';

-- AlterTable
ALTER TABLE "email_token" ADD COLUMN "new_email" TEXT;
