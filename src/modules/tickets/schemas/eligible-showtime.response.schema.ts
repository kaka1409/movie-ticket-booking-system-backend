import { z } from 'zod';
import { formatTime } from 'src/common/utils/format-time';

/** Movable-to showtimes: same movie, different row, >1h out. start/end formatted HH:mm; date sliced. */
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
  format: z.object({ name: z.string() }),
  room: EligibleRoomRowSchema,
});

export const EligibleShowtimeResponseSchema =
  EligibleShowtimeRowSchema.transform((row) => ({
    showtimeId: row.id,
    date: row.date.toISOString().slice(0, 10),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format.name,
    cinema: row.room.cinema,
    room: { id: row.room.id, name: row.room.name },
  }));

export type EligibleShowtimeResponse = z.output<
  typeof EligibleShowtimeResponseSchema
>;
