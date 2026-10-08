-- CreateIndex
CREATE INDEX "booking_user_id_showtime_id_idx" ON "booking"("user_id", "showtime_id");

-- CreateIndex
CREATE INDEX "booking_status_expires_at_idx" ON "booking"("status", "expires_at");

-- CreateIndex
CREATE INDEX "review_movie_id_idx" ON "review"("movie_id");

-- CreateIndex
CREATE INDEX "seat_reservation_booking_id_idx" ON "seat_reservation"("booking_id");

-- CreateIndex
CREATE INDEX "showtime_movie_id_date_idx" ON "showtime"("movie_id", "date");
