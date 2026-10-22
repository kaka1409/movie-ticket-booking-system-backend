/*
  Warnings:

  - You are about to drop the column `response_code` on the `idempotency_key` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "idempotency_key" DROP COLUMN "response_code",
ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
