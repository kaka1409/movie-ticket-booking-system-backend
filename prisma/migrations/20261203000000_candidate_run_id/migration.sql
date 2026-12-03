-- `movie_research_candidate.run_id` points at the run that FIRST discovered
-- the candidate. Nullable + SET NULL so deleting a run never blocks or
-- cascades candidate history; no backfill (pre-existing rows stay NULL).

-- AlterTable
ALTER TABLE "movie_research_candidate" ADD COLUMN "run_id" UUID;

-- CreateIndex
CREATE INDEX "movie_research_candidate_run_id_idx" ON "movie_research_candidate"("run_id");

-- AddForeignKey
ALTER TABLE "movie_research_candidate" ADD CONSTRAINT "movie_research_candidate_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "movie_research_run"("id") ON DELETE SET NULL ON UPDATE CASCADE;
