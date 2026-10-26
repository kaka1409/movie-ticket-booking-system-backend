import { z } from 'zod';

/** Admin payment-method row: identity + both locales + runtime sell state. */
export const AdminPaymentMethodResponseSchema = z.object({
  id: z.string(),
  nameEn: z.string(),
  nameVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  descriptionEn: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  descriptionVi: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  /** gateway adapter enabled (env) — sellable = isActive AND adapterEnabled. */
  adapterEnabled: z.boolean(),
});

export type AdminPaymentMethodResponse = z.infer<
  typeof AdminPaymentMethodResponseSchema
>;
