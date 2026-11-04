ALTER TABLE "cinema"
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION;

-- Approximate coordinates for the demo venues. Administrators can correct them
-- through the cinema API; distance is shown as a straight-line estimate.
UPDATE "cinema"
SET "latitude" = 10.8507, "longitude" = 106.7718
WHERE "address" LIKE '216 Vo Van Ngan%';

UPDATE "cinema"
SET "latitude" = 10.8314, "longitude" = 106.6690
WHERE "address" LIKE '19 Quang Trung%';

UPDATE "cinema"
SET "latitude" = 10.7741, "longitude" = 106.7036
WHERE "address" LIKE '135 Nguyen Hue%';

UPDATE "cinema"
SET "latitude" = 10.8109, "longitude" = 106.6675
WHERE "address" LIKE '11 Cuu Long%';

UPDATE "cinema"
SET "latitude" = 10.7510, "longitude" = 106.6100
WHERE "address" LIKE '158 Bui Tu Toan%';

UPDATE "cinema"
SET "latitude" = 21.0350, "longitude" = 105.8120
WHERE "address" LIKE '282 Dao Tan%';
