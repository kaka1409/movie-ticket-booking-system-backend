-- ─────────────────────────────────────────────────────────────────────────────
-- Rolling demo schedule — safe to re-run at any time.
--
-- Why rolling: every date is derived from *today in the cinema zone*
-- (Asia/Ho_Chi_Minh), so the next `horizon_days` days are always populated no
-- matter when the script runs. A daily run keeps the horizon permanently full
-- without ever wiping bookings again.
--
-- Idempotent: a schedule cell is (room_id, date, start_time) and only missing
-- cells are inserted, so a second run the same day inserts nothing.
-- `showtime_room_no_overlap` (gist EXCLUDE on room_id + tsrange) stays the
-- database arbiter against double-booking a room.
--
-- Knobs: horizon_days (block 2), the slot ladder (block 2), the room -> format
-- convention (block 2).
--
-- NOTE: Prisma's @default(uuid()) is client-side, so showtime.id has no DB
-- default — a raw INSERT must supply gen_random_uuid().
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- ── 1) Prune ────────────────────────────────────────────────────────────────
-- Drop showtimes that are already over so the table does not grow forever.
-- A showtime with a booking is kept: `booking.showtime_id` is ON DELETE RESTRICT.
DELETE FROM showtime s
WHERE s.date < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
  AND NOT EXISTS (SELECT 1 FROM booking b WHERE b.showtime_id = s.id);

-- ── 2) Top up the rolling horizon ───────────────────────────────────────────
-- Slot ladder 09:00 / 12:30 / 16:00 / 19:30 (3 h 30 apart). The longest movie is
-- 195 min + 15 min cleaning buffer = 210 min, so a slot can never reach the next
-- one — and the last slot still ends by 23:00 (no midnight crossover).
-- Today keeps only slots starting more than 30 min from now.
-- Room #1 (first by cinema name, then room name) gets no ladder slot today: it
-- is reserved for the on-demand "starts in ~15 min" showtime (block 4), so both
-- blocks can be run in any order.
-- Format is a demo convention (there is no room -> format column in the schema).
WITH params AS (
  -- Cinema wall clock (+07). The server may run in UTC, so never rely on the
  -- session timezone for these dates.
  SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS local_now,
         7::int AS horizon_days
),
days AS (
  SELECT (p.local_now::date + i) AS day,
         i::int AS day_no
  FROM params p,
       generate_series(0, (SELECT horizon_days - 1 FROM params)) AS i
),
rooms AS (
  SELECT r.id AS room_id,
         row_number() OVER (ORDER BY c.name, r.name) AS room_no,
         CASE
           WHEN r.name IN ('Screen 4', 'Screen 6') THEN 'IMAX'
           WHEN r.name = 'Screen 5' THEN '4DX'
           ELSE '2D'
         END AS format_name
  FROM room r
  JOIN cinema c ON c.id = r.cinema_id
),
movies AS (
  SELECT m.id,
         m.duration,
         row_number() OVER (ORDER BY m.slug) AS movie_no,
         count(*) OVER () AS movie_count
  FROM movie m
  WHERE m.status = 'now_showing'
),
slots AS (
  SELECT * FROM (VALUES
    (1, '09:00'::time),
    (2, '12:30'::time),
    (3, '16:00'::time),
    (4, '19:30'::time)
  ) AS t(slot_no, start_time)
)
INSERT INTO showtime (id, movie_id, room_id, format_id, date, start_time, end_time)
SELECT gen_random_uuid(),
       mv.id,
       rm.room_id,
       f.id,
       d.day,
       s.start_time,
       (d.day::timestamp + s.start_time
        + (mv.duration + 15) * interval '1 minute')::time
FROM days d
CROSS JOIN rooms rm
CROSS JOIN slots s
CROSS JOIN params p
-- Stable pick per (date, room, slot): md5 keeps the schedule deterministic, so
-- the same date always maps to the same movie no matter when the run happens.
-- 7 hex digits -> bit(28) -> always-positive int -> modulo the movie count.
JOIN movies mv
  ON mv.movie_no =
       (('x' || substr(md5(d.day::text || rm.room_id::text || s.slot_no::text), 1, 7))::bit(28)::int
        % (SELECT movie_count FROM movies LIMIT 1)) + 1
JOIN format f ON f.name = rm.format_name
WHERE (d.day_no > 0 OR s.start_time > p.local_now::time + interval '30 minutes')
  AND NOT (d.day_no = 0 AND rm.room_no = 1)
  AND NOT EXISTS (
    SELECT 1
    FROM showtime x
    WHERE x.room_id = rm.room_id
      AND x.date = d.day
      AND x.start_time = s.start_time
  );

COMMIT;

-- ── 3) Verify ───────────────────────────────────────────────────────────────
-- Expect one row per day in the horizon, 120 slots for a full day.
SELECT date,
       count(*) AS slots,
       count(DISTINCT room_id) AS rooms,
       count(DISTINCT movie_id) AS movies,
       min(start_time) AS first_start,
       max(end_time) AS last_end
FROM showtime
WHERE date >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
GROUP BY date
ORDER BY date;

-- Expect 0: nothing already started.
SELECT count(*) AS past_showtimes
FROM showtime
WHERE (date + start_time) <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh');

-- Expect 0 rows: no two showtimes share a room and a time on the same day.
SELECT a.id, b.id
FROM showtime a
JOIN showtime b
  ON a.room_id = b.room_id
 AND a.date = b.date
 AND a.id < b.id
 AND a.start_time < b.end_time
 AND b.start_time < a.end_time
LIMIT 5;

-- ── 4) Optional: a showtime starting ~15 min from now (check-in demos) ──────
-- Check-in only opens at showtimeStart, and the modification/transfer window
-- closes 1 h before it, so a demo that needs an immediate scan needs a slot
-- that starts almost now. Run this right before the demo, uncomment first.
-- It clears today's ladder rows of the target room (booking-free ones only),
-- which is why block 2 skips that room for day 0.
/*
BEGIN;

DELETE FROM showtime s
WHERE s.room_id = (
        SELECT r.id
        FROM room r
        JOIN cinema c ON c.id = r.cinema_id
        ORDER BY c.name, r.name
        LIMIT 1
      )
  AND s.date = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
  AND NOT EXISTS (SELECT 1 FROM booking b WHERE b.showtime_id = s.id);

INSERT INTO showtime (id, movie_id, room_id, format_id, date, start_time, end_time)
SELECT gen_random_uuid(),
       mv.id,
       r.id,
       f.id,
       (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
       date_trunc('minute', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '15 minutes')::time,
       date_trunc('minute', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '15 minutes'
                  + (mv.duration + 15) * interval '1 minute')::time
FROM room r
JOIN cinema c ON c.id = r.cinema_id
JOIN movie mv ON mv.slug = 'zootopia-2'
JOIN format f ON f.name = '2D'
WHERE r.id = (
        SELECT r2.id
        FROM room r2
        JOIN cinema c2 ON c2.id = r2.cinema_id
        ORDER BY c2.name, r2.name
        LIMIT 1
      );

SELECT s.id, c.name AS cinema, r.name AS room, m.slug,
       s.date, s.start_time, s.end_time
FROM showtime s
JOIN room r   ON r.id = s.room_id
JOIN cinema c ON c.id = r.cinema_id
JOIN movie m  ON m.id = s.movie_id
WHERE s.date = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
  AND s.start_time >= date_trunc('minute', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::time
ORDER BY s.start_time
LIMIT 5;

COMMIT;
*/
