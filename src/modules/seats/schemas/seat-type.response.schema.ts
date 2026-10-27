import { z } from 'zod';

/**
 * Admin catalog row. `basePrice` arrives as a Prisma `Decimal`, which has no
 * JSON form — it is normalised to a number at the boundary like every price.
 */
export const SeatTypeResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  basePrice: z.unknown().transform((value) => Number(value)),
});

export type SeatTypeResponse = z.infer<typeof SeatTypeResponseSchema>;
