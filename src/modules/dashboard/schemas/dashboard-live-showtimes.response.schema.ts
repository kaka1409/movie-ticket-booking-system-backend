import { z } from 'zod';

export const LiveShowtimeStatusSchema = z.enum([
  'selling',
  'almost_full',
  'sold_out',
  'in_screen',
  'ended',
]);

/** `GET /admin/dashboard/live-showtimes` — today's operations monitor row. */
export const DashboardLiveShowtimeSchema = z.object({
  id: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  movieTitle: z.string(),
  posterUrl: z.string().nullable(),
  cinemaName: z.string(),
  roomName: z.string(),
  roomNameVi: z.string().nullable(),
  format: z.string(),
  bookedSeats: z.number(),
  checkedInSeats: z.number(),
  totalSeats: z.number(),
  status: LiveShowtimeStatusSchema,
});

export const DashboardLiveShowtimesResponseSchema = z.array(
  DashboardLiveShowtimeSchema,
);

export type DashboardLiveShowtime = z.output<
  typeof DashboardLiveShowtimeSchema
>;
