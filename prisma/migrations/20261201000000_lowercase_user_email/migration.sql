-- Normalize user.email to lowercase. Auth DTOs @Transform emails before
-- validation and the Google sign-in path lowercases the ID-token claim, so
-- every new write is already lowercase — this backfills historical rows.
-- NOTE: if the table contains rows that differ only by case (e.g.
-- 'A@x.com' and 'a@x.com'), this UPDATE will fail on the unique constraint;
-- deduplicate those accounts manually before re-running.
UPDATE "user" SET "email" = lower("email") WHERE "email" <> lower("email");
