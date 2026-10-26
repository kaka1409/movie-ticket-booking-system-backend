import { z } from 'zod';

/** Admin food item row: identity + both locale names + live flag and usage. */
export const AdminFoodItemResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  category: z.string(),
  price: z.unknown().transform((value) => Number(value)),
  image: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  isActive: z.boolean(),
  bookingCount: z.number().int(),
});

export type AdminFoodItemResponse = z.infer<typeof AdminFoodItemResponseSchema>;
