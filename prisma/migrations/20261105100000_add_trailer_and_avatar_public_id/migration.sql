-- AlterTable
ALTER TABLE "movie" ADD COLUMN     "trailer_url" TEXT;

-- AlterTable
ALTER TABLE "movie_research_candidate" ADD COLUMN     "trailer_url" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "avatar_public_id" TEXT;
