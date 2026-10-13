-- AlterTable
ALTER TABLE "movie" ADD COLUMN "synopsis_vi" TEXT,
ADD COLUMN "featured_label_vi" TEXT,
ADD COLUMN "featured_description_vi" TEXT;

-- AlterTable
ALTER TABLE "genre" ADD COLUMN "name_vi" TEXT;

-- AlterTable
ALTER TABLE "format" ADD COLUMN "name_vi" TEXT;

-- AlterTable
ALTER TABLE "age_rating" ADD COLUMN "name_vi" TEXT;

-- AlterTable
ALTER TABLE "combo" ADD COLUMN "name_vi" TEXT,
ADD COLUMN "description_vi" TEXT;

-- AlterTable
ALTER TABLE "food_item" ADD COLUMN "name_vi" TEXT;
