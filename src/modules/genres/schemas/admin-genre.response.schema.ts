import { z } from 'zod';

/** Admin catalog row for genres/formats/age-ratings (same shape + usage). */
export const AdminGenreResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  movieCount: z.number().int(),
});

export type AdminGenreResponse = z.infer<typeof AdminGenreResponseSchema>;
