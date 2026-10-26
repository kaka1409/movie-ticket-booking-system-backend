import { z } from 'zod';

/** Admin format row: identity + live flag + showtime usage. */
export const AdminFormatResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  showtimeCount: z.number().int(),
});

export type AdminFormatResponse = z.infer<typeof AdminFormatResponseSchema>;
