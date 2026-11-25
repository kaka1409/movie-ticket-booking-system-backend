import { z } from 'zod';
import { formatTime } from 'src/common/utils/format-time';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { toDateKey } from 'src/common/utils/date-key.util';

/** Movable-to showtimes: same movie, same cinema, different row, outside the mutation window. start/end formatted HH:mm; date sliced. */
const EligibleCinemaRowSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const EligibleRoomRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
  cinema: EligibleCinemaRowSchema,
});

const EligibleShowtimeRowSchema = z.object({
  id: z.string(),
  date: z.date(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.object({ name: z.string(), nameVi: z.string().nullable() }),
  room: EligibleRoomRowSchema,
});

/**
 * `requiresSeatSelection` is the server's rule, not a frontend guess: seat ids
 * belong to a room, so a different room means the current seats do not exist
 * on the target seat map and must be picked again.
 *
 * `format` is catalog content, so it honours `?lang=` like every other catalog
 * read; `name` is the canonical fallback because `name_vi` starts out null.
 */
export function buildEligibleShowtimeResponseSchema(
  currentRoomId: string,
  lang: SupportedLocale,
) {
  return EligibleShowtimeRowSchema.transform((row) => ({
    showtimeId: row.id,
    date: toDateKey(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format:
      pickLocaleText(row.format.name, row.format.nameVi, lang) ??
      row.format.name,
    cinema: row.room.cinema,
    room: {
      id: row.room.id,
      name: row.room.name,
      nameVi: row.room.nameVi,
    },
    requiresSeatSelection: row.room.id !== currentRoomId,
  }));
}

export type EligibleShowtimeResponse = z.output<
  ReturnType<typeof buildEligibleShowtimeResponseSchema>
>;
