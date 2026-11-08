import { z } from 'zod';
import { PaymentMethod } from 'src/generated/prisma/client';

const PaymentMethodHealthSchema = z.object({
  success: z.number(),
  failed: z.number(),
  pending: z.number(),
  expired: z.number(),
  revenue: z.number(),
});

/** `GET /admin/dashboard/payment-health` — per-method stats + gateway state. */
export const DashboardPaymentHealthResponseSchema = z.object({
  demoMode: z.boolean(),
  methods: z.array(
    z.object({
      id: z.enum(PaymentMethod),
      nameEn: z.string(),
      nameVi: z.string().nullable(),
      descriptionEn: z.string(),
      descriptionVi: z.string().nullable(),
      sortOrder: z.number(),
      isActive: z.boolean(),
      adapterEnabled: z.boolean(),
      stats: PaymentMethodHealthSchema,
    }),
  ),
});

export type DashboardPaymentHealth = z.output<
  typeof DashboardPaymentHealthResponseSchema
>;
