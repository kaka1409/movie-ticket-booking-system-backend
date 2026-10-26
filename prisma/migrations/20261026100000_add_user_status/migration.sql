-- Ban/unban: account lifecycle beside `role` (the user keeps the history — a
-- ban is not a delete). DEFAULT 'active' backfills every existing row.

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('active', 'banned');

-- AlterTable (DEFAULT backfills every existing row)
ALTER TABLE "user" ADD COLUMN "status" "user_status" NOT NULL DEFAULT 'active';
