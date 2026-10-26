import { z } from 'zod';

/** Admin cast list + single-entry writes for a movie (`CastEntry`). */
const MovieCastItemSchema = z.object({
  castId: z.string(),
  roleName: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  sortOrder: z.number().int(),
  name: z.string(),
  imageUrl: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
});

export const MovieCastListSchema = z.object({
  movieId: z.string(),
  items: z.array(MovieCastItemSchema),
});

export type MovieCastListResponse = z.infer<typeof MovieCastListSchema>;
export type MovieCastItem = z.infer<typeof MovieCastItemSchema>;
