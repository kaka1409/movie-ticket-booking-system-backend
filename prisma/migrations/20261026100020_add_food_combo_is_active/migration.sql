-- Admin snack-step toggles: false hides a row from public reads while the
-- booking history (BookingFood / BookingCombo, Restrict FKs) stays intact —
-- referenced rows can be deactivated, never deleted.

-- AlterTable
ALTER TABLE "food_item" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "combo"     ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
