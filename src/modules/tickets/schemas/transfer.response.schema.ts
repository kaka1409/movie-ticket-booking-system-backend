import { z } from 'zod';

/** Prisma row → wire shape for a freshly opened offer (no seat subset: the
 * whole ticket travels, and `amount` is frozen at creation). */
const TransferDetailRowSchema = z.object({
  id: z.string(),
  status: z.string(),
  recipientId: z.string(),
  amount: z.unknown(),
  createdAt: z.date(),
});

export const TransferDetailResponseSchema = TransferDetailRowSchema.transform(
  (transfer) => ({
    id: transfer.id,
    status: transfer.status,
    recipientId: transfer.recipientId,
    amount: Number(transfer.amount),
    createdAt: transfer.createdAt.toISOString(),
  }),
);

export type TransferDetailResponse = z.output<
  typeof TransferDetailResponseSchema
>;

/** Accept / decline / cancel: the row id plus the state it landed in. */
export const TransferDecisionResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
});

export type TransferDecisionResponse = z.output<
  typeof TransferDecisionResponseSchema
>;
