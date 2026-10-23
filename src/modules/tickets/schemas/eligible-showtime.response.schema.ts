import { z } from 'zod';
import { formatTime } from 'src/common/utils/format-time';

/** Movable-to showtimes: same movie, same cinema, different row, >1h out. start/end formatted HH:mm; date sliced. */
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

/**
 * `requiresSeatSelection` is the server's rule, not a frontend guess: seat ids
 * belong to a room, so a different room means the current seats do not exist
 * on the target seat map and must be picked again.
 */
export function buildEligibleShowtimeResponseSchema(currentRoomId: string) {
  return EligibleShowtimeRowSchema.transform((row) => ({
    showtimeId: row.id,
    date: row.date.toISOString().slice(0, 10),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format.name,
    cinema: row.room.cinema,
    room: { id: row.room.id, name: row.room.name },
    requiresSeatSelection: row.room.id !== currentRoomId,
  }));
}

export type EligibleShowtimeResponse = z.output<
  ReturnType<typeof buildEligibleShowtimeResponseSchema>
>;
