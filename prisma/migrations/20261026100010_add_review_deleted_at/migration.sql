-- Review moderation soft delete. Owner deletes stay hard; the admin branch of
-- DELETE /reviews/:id stamps this column instead. Partial index = the live
-- read path (every public/owner query adds deleted_at IS NULL).

-- AlterTable
ALTER TABLE "review" ADD COLUMN "deleted_at" TIMESTAMPTZ;

-- Partial index for the public/owner read path (live rows only)
CREATE INDEX "review_deleted_at_live_idx" ON "review"("deleted_at") WHERE "deleted_at" IS NULL;
