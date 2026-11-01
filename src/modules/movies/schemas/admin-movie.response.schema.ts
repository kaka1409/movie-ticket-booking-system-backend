import { z } from 'zod';
import { MovieStatus } from 'src/generated/prisma/client';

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
    .transform((value) => value?.toISOString().slice(0, 10) ?? undefined),
  ageRatingId: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  ageRatingName: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  /** Effective score (0–10): live-review average, else the editorial score. */
  rating: z.unknown().transform((value) => Number(value)),
  /** Curated score (0–10) the edit form reads back. */
  editorialRating: z.unknown().transform((value) => Number(value)),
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
    .transform((value) => value?.toISOString().slice(0, 10) ?? undefined),
  featuredTo: z
    .date()
    .nullable()
    .transform((value) => value?.toISOString().slice(0, 10) ?? undefined),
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
