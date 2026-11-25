import { z } from 'zod';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Admin showtime write payload (POST/PATCH/DELETE answers). `date` is the
 * cinema wall clock day as `YYYY-MM-DD`; `startTime`/`endTime` are already
 * `HH:mm` strings (`formatTime` ran in the service).
 */
export const AdminShowtimeResponseSchema = z.object({
  id: z.string(),
  movie: z.object({ id: z.string(), slug: z.string(), title: z.string() }),
  room: z.object({
    id: z.string(),
    name: z.string(),
    nameVi: z.string().nullable(),
    cinema: z.object({ id: z.string(), name: z.string() }),
  }),
  format: z.object({ id: z.string(), name: z.string() }),
  date: z.date().transform((value) => toDateKey(value)),
  startTime: z.string(),
  endTime: z.string(),
});

export type AdminShowtimeResponse = z.infer<typeof AdminShowtimeResponseSchema>;
