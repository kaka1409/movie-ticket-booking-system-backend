import { z } from 'zod';
import { MovieStatus } from 'src/generated/prisma/client';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Admin table row for GET /movies/list: every status, both locale name
 * columns for genres, and the featured block read back for the edit form.
 */
export const AdminMovieResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  status: z.enum(MovieStatus),
  posterUrl: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  trailerUrl: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  synopsis: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  synopsisVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  director: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  language: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  duration: z
    .number()
    .nullable()
    .transform((value) => value ?? undefined),
  releaseDate: z
    .date()
    .nullable()
    .transform((value) => (value ? toDateKey(value) : undefined)),
  ageRatingId: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  ageRatingName: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  /** Live-review average (0–10), `null` while the movie has no review. */
  rating: z
    .unknown()
    .transform((value) => (value == null ? null : Number(value))),
  isFeatured: z.boolean(),
  featuredLabel: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  featuredLabelVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  featuredDescription: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  featuredDescriptionVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  featuredFrom: z
    .date()
    .nullable()
    .transform((value) => (value ? toDateKey(value) : undefined)),
  featuredTo: z
    .date()
    .nullable()
    .transform((value) => (value ? toDateKey(value) : undefined)),
  featuredOrder: z
    .number()
    .int()
    .nullable()
    .transform((value) => value ?? undefined),
  genres: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      nameVi: z.string().nullable(),
    }),
  ),
});

export type AdminMovieResponse = z.infer<typeof AdminMovieResponseSchema>;
