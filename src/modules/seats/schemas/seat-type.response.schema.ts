import { z } from 'zod';

/**
 * Admin catalog row. `basePrice` arrives as a Prisma `Decimal`, which has no
 * JSON form — it is normalised to a number at the boundary like every price.
 * `seatCount`/`configCount` let the admin UI warn before deleting a type.
 */
export const SeatTypeResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  basePrice: z.unknown().transform((value) => Number(value)),
  seatCount: z.number(),
  configCount: z.number(),
});

export type SeatTypeResponse = z.infer<typeof SeatTypeResponseSchema>;
