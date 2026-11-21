-- AlterTable
ALTER TABLE "ticket_modification" ALTER COLUMN "from_showtime_id" DROP NOT NULL,
ALTER COLUMN "to_showtime_id" DROP NOT NULL;

-- Repair: a pointer to a showtime that no longer exists (it was deleted after
-- the booking moved away) becomes NULL. The audit row itself must survive —
-- its unique ticket_id is the one-change-per-ticket lock.
UPDATE "ticket_modification" m SET "from_showtime_id" = NULL
WHERE m."from_showtime_id" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "showtime" s WHERE s."id" = m."from_showtime_id");

UPDATE "ticket_modification" m SET "to_showtime_id" = NULL
WHERE m."to_showtime_id" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "showtime" s WHERE s."id" = m."to_showtime_id");

-- CreateIndex
CREATE INDEX "ticket_modification_from_showtime_id_idx" ON "ticket_modification"("from_showtime_id");

-- CreateIndex
CREATE INDEX "ticket_modification_to_showtime_id_idx" ON "ticket_modification"("to_showtime_id");

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_from_showtime_id_fkey" FOREIGN KEY ("from_showtime_id") REFERENCES "showtime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_to_showtime_id_fkey" FOREIGN KEY ("to_showtime_id") REFERENCES "showtime"("id") ON DELETE SET NULL ON UPDATE CASCADE;
