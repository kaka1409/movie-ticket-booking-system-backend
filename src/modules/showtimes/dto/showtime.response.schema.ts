import { z } from 'zod';
import { formatTime } from 'src/common/utils/format-time';

/**
 * Showtime response shapes for `GET /showtimes` (grouped rows),
 * `GET /showtimes/:id` (detail) and the modify-flow eligible list.
 *
 * Nullability mirrors this module's contract (NOT the booking mapper's):
 * `posterUrl` falls back to `undefined` (dropped from JSON),
 * `duration` to `0`, `ageRating`/`badge` to `''`.
 */
const ShowtimeMovieRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  posterUrl: z.string().nullable(),
  duration: z.number().nullable(),
  ageRating: z.string().nullable(),
});

const ShowtimeMovieResponseSchema = ShowtimeMovieRowSchema.transform(
  (movie) => ({
    id: movie.id,
    title: movie.title,
    slug: movie.slug,
    posterUrl: movie.posterUrl ?? undefined,
    duration: movie.duration ?? 0,
    ageRating: movie.ageRating ?? '',
  }),
);

const ShowtimeCinemaRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  badge: z.string().nullable(),
});

const ShowtimeCinemaResponseSchema = ShowtimeCinemaRowSchema.transform(
  (cinema) => ({
    id: cinema.id,
    name: cinema.name,
    address: cinema.address,
    badge: cinema.badge ?? '',
  }),
);

const ShowtimeRoomResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const ShowtimeDetailRowSchema = z.object({
  id: z.string(),
  date: z.date(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.string(),
  movie: ShowtimeMovieRowSchema,
  room: ShowtimeRoomResponseSchema.extend({
    cinema: ShowtimeCinemaRowSchema,
  }),
});

export const ShowtimeDetailResponseSchema = ShowtimeDetailRowSchema.transform(
  (row) => ({
    id: row.id,
    date: row.date.toISOString().slice(0, 10),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format,
    movie: ShowtimeMovieResponseSchema.parse(row.movie),
    cinema: ShowtimeCinemaResponseSchema.parse(row.room.cinema),
    room: ShowtimeRoomResponseSchema.parse(row.room),
  }),
);

export type ShowtimeDetailResponse = z.output<
  typeof ShowtimeDetailResponseSchema
>;

/** One slot inside a grouped cinema — `isAvailable` is attached by the service. */
const ShowtimeSlotRowSchema = z.object({
  id: z.string(),
  startTime: z.date(),
  endTime: z.date(),
  format: z.string(),
  room: ShowtimeRoomResponseSchema,
});

export const ShowtimeSlotResponseSchema = ShowtimeSlotRowSchema.transform(
  (row) => ({
    id: row.id,
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    format: row.format,
    roomId: row.room.id,
    roomName: row.room.name,
  }),
);

export type ShowtimeSlotResponse = z.output<typeof ShowtimeSlotResponseSchema>;
