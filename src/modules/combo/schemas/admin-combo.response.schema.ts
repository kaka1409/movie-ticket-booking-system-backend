import { z } from 'zod';

/** Admin combo row: identity + live flag + usage. */
export const AdminComboResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  description: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  descriptionVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  price: z.unknown().transform((value) => Number(value)),
  image: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  tag: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  isActive: z.boolean(),
  bookingCount: z.number().int(),
});

export type AdminComboResponse = z.infer<typeof AdminComboResponseSchema>;
