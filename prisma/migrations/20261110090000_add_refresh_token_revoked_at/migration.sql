-- Timestamp of the revoke: refresh rotation measures its reuse grace window
-- from it, so a parallel refresh from the same client is not read as theft.
ALTER TABLE "refresh_token" ADD COLUMN "revoked_at" TIMESTAMPTZ;
