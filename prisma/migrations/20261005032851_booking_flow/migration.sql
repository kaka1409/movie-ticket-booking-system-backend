-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "contact_name" TEXT,
ADD COLUMN     "contact_phone" TEXT,
ADD COLUMN     "expires_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "reason" TEXT;

-- CreateTable
CREATE TABLE "seat_reservation" (
    "id" UUID NOT NULL,
    "showtime_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "booking_id" UUID,
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seat_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "seat_reservation_user_id_showtime_id_idx" ON "seat_reservation"("user_id", "showtime_id");

-- CreateIndex
CREATE INDEX "seat_reservation_expires_at_idx" ON "seat_reservation"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "seat_reservation_showtime_id_seat_id_key" ON "seat_reservation"("showtime_id", "seat_id");

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_showtime_id_fkey" FOREIGN KEY ("showtime_id") REFERENCES "showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
