-- AlterTable
ALTER TABLE "movie" ADD COLUMN     "featured_description" TEXT,
ADD COLUMN     "featured_from" DATE,
ADD COLUMN     "featured_label" TEXT,
ADD COLUMN     "featured_order" INTEGER,
ADD COLUMN     "featured_to" DATE,
ADD COLUMN     "is_featured" BOOLEAN NOT NULL DEFAULT false;
