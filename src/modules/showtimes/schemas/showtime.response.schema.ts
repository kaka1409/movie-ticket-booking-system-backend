import { z } from 'zod';
import { formatTime } from 'src/common/utils/format-time';
import { toDateKey } from 'src/common/utils/date-key.util';

/** Grouped/detail/eligible shapes. Nullability per this contract: posterUrl→undefined, duration→0, ageRating/badge→''. */
const ShowtimeMovieRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  posterUrl: z.string().nullable(),
  duration: z.number().nullable(),
  ageRating: z.object({ name: z.string() }).nullable(),
});

const ShowtimeMovieResponseSchema = ShowtimeMovieRowSchema.transform(
  (movie) => ({
    id: movie.id,
    title: movie.title,
    slug: movie.slug,
    posterUrl: movie.posterUrl ?? undefined,
    duration: movie.duration ?? 0,
    ageRating: movie.ageRating?.name ?? '',
  }),
);

const ShowtimeCinemaRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  badge: z.string().nullable(),
});

const ShowtimeCinemaResponseSchema = ShowtimeCinemaRowSchema.transform(
  (cinema) => ({
    id: cinema.id,
    name: cinema.name,
    address: cinema.address,
    latitude: cinema.latitude,
    longitude: cinema.longitude,
    badge: cinema.badge ?? '',
  }),
);

const ShowtimeRoomResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
});

const ShowtimeDetailRowSchema = z.object({
  id: z.string(),
  date: z.date(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.object({ name: z.string() }),
  movie: ShowtimeMovieRowSchema,
  room: ShowtimeRoomResponseSchema.extend({
    cinema: ShowtimeCinemaRowSchema,
  }),
});

export const ShowtimeDetailResponseSchema = ShowtimeDetailRowSchema.transform(
  (row) => ({
    id: row.id,
    date: toDateKey(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format.name,
    movie: ShowtimeMovieResponseSchema.parse(row.movie),
    cinema: ShowtimeCinemaResponseSchema.parse(row.room.cinema),
    room: ShowtimeRoomResponseSchema.parse(row.room),
  }),
);

export type ShowtimeDetailResponse = z.output<
  typeof ShowtimeDetailResponseSchema
>;

const ShowtimeSlotRowSchema = z.object({
  id: z.string(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.object({ name: z.string() }),
  room: ShowtimeRoomResponseSchema,
});

export const ShowtimeSlotResponseSchema = ShowtimeSlotRowSchema.transform(
  (row) => ({
    id: row.id,
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format.name,
    roomId: row.room.id,
    roomName: row.room.name,
    roomNameVi: row.room.nameVi,
  }),
);

export type ShowtimeSlotResponse = z.output<typeof ShowtimeSlotResponseSchema>;
