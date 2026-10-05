-- Demo data fix for booking flow development (2026-10-05)
-- Idempotent: safe to re-run. Execute in pgAdmin Query Tool against database `primeseat`.
--
-- Why (seed data is stale, do NOT run `pnpm prisma db seed`):
--   1. Rows I/J (SweetBox) only have seats 1-4 and segments {1-2},{3-4} —
--      the frontend expects 4 couple-pairs per row
--      (seats 1-8, segments {1-2},{3-4},{5-6},{7-8}).
--   2. All showtimes are in the past (seed dates are frozen to the seed day),
--      so GET /showtimes/dates returns nothing and booking cannot be smoke-tested.

BEGIN;

-- 1. SweetBox seats I/J 5-8 for every room (+240 rows: 8 per room x 30 rooms)
INSERT INTO seat (id, room_id, seat_type_id, row_label, seat_number)
SELECT gen_random_uuid(), r.id, st.id, v.row_label, v.n
FROM room r
CROSS JOIN (VALUES ('I',5),('I',6),('I',7),('I',8),('J',5),('J',6),('J',7),('J',8)) AS v(row_label, n)
JOIN seat_type st ON st.name = 'SweetBox'
ON CONFLICT (room_id, row_label, seat_number) DO NOTHING;

-- 2. Room seat config segments {5-6},{7-8} for rows I/J (+120 rows: 4 per room x 30 rooms)
INSERT INTO room_seat_config (id, room_id, row_label, segment_start, segment_end, seat_type_id)
SELECT gen_random_uuid(), r.id, v.row_label, v.s, v.e, st.id
FROM room r
CROSS JOIN (VALUES ('I',5,6),('I',7,8),('J',5,6),('J',7,8)) AS v(row_label, s, e)
JOIN seat_type st ON st.name = 'SweetBox'
ON CONFLICT (room_id, row_label, segment_start) DO NOTHING;

-- 3. Shift all past showtimes into the future, preserving the 7-day spread
--    (oldest date -> tomorrow). No-op when nothing is in the past.
UPDATE showtime
SET date = current_date + (date - (SELECT MIN(date) FROM showtime)) + 1
WHERE date < current_date + 1;

COMMIT;
