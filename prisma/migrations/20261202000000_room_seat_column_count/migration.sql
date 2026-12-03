-- Seat-map gap preservation: `room.seat_column_count` records the editor's
-- grid width in seat columns. The center aisle gutter is NOT a column, so seat
-- numbers run 1..seat_column_count continuously across it and unpainted
-- columns become real gaps between RoomSeatConfig segments. NULL marks a
-- legacy layout — consumers keep the old fold-by-count render path.

-- AlterTable
ALTER TABLE "room" ADD COLUMN "seat_column_count" INTEGER;
