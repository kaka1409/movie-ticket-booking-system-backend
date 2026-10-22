-- Notice code + its params. The wire text (title/message/href/actionLabel) is
-- re-rendered from these at read time, so one inbox can be read in either
-- language (`GET /notifications?lang=`) without rewriting rows. Both columns are
-- nullable on purpose: rows written before the codes existed keep serving their
-- stored English text as the fallback (see templates.ts + the response schema).

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "code" TEXT,
ADD COLUMN     "params" JSONB;
