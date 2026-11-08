import { z } from 'zod';

/** `GET /admin/dashboard/top-movies` — box office leaderboard row. */
export const DashboardTopMovieSchema = z.object({
  rank: z.number(),
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  posterUrl: z.string().nullable(),
  genre: z.string(),
  revenue: z.number(),
  ticketsSold: z.number(),
  occupancyRate: z.number(),
});

export const DashboardTopMoviesResponseSchema = z.array(
  DashboardTopMovieSchema,
);

export type DashboardTopMovie = z.output<typeof DashboardTopMovieSchema>;
