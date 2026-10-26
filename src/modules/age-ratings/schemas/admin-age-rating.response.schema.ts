import { z } from 'zod';

/** Admin age rating row: identity + live flag + movie usage. */
export const AdminAgeRatingResponseSchema = z.object({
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

export type AdminAgeRatingResponse = z.infer<
  typeof AdminAgeRatingResponseSchema
>;
