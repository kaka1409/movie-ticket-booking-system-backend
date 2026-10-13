import { z } from 'zod';

/**
 * Showtimes a ticket can move to (`GET /tickets/:id/modify/eligible-showtimes`):
 * same movie, different row, starting more than an hour out.
 *
 * `startTime`/`endTime` stay raw `Date`s (Express JSON-serializes them to ISO,
 * exactly as the old hand mapper did) — only the calendar `date` is sliced.
 */
const EligibleCinemaRowSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const EligibleRoomRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  cinema: EligibleCinemaRowSchema,
});

const EligibleShowtimeRowSchema = z.object({
  id: z.string(),
  date: z.date(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.string(),
  room: EligibleRoomRowSchema,
});

export const EligibleShowtimeResponseSchema =
  EligibleShowtimeRowSchema.transform((row) => ({
    showtimeId: row.id,
    date: row.date.toISOString().slice(0, 10),
    startTime: row.startTime,
    endTime: row.endTime,
    format: row.format,
    cinema: row.room.cinema,
    room: { id: row.room.id, name: row.room.name },
  }));

export type EligibleShowtimeResponse = z.output<
  typeof EligibleShowtimeResponseSchema
>;
