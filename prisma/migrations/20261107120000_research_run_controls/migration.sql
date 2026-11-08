-- AlterTable
ALTER TABLE "movie_research_run" ADD COLUMN     "model" TEXT,
ADD COLUMN     "processed" INTEGER NOT NULL DEFAULT 0;
