-- Google Sign-In: `user.google_sub` stores the verified `sub` claim of the
-- Google ID token. Unique so one Google identity can never own two accounts;
-- NULL keeps password-only accounts untouched.

-- AlterTable
ALTER TABLE "user" ADD COLUMN "google_sub" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "user_google_sub_key" ON "user"("google_sub");
