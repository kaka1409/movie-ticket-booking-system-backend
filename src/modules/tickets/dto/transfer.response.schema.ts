import { z } from 'zod';

/**
 * Transfer shapes: `POST /tickets/:id/transfer` returns the full pending
 * row; sender-cancel / recipient-accept / recipient-decline return the
 * `{id, status}` decision only.
 */
const TransferDetailRowSchema = z.object({
  id: z.string(),
  status: z.string(),
  recipientId: z.string(),
  transferredSeats: z.array(z.string()),
  transferSnacks: z.boolean(),
  createdAt: z.date(),
});

export const TransferDetailResponseSchema = TransferDetailRowSchema.transform(
  (transfer) => ({
    id: transfer.id,
    status: transfer.status,
    recipientId: transfer.recipientId,
    seatIds: [...transfer.transferredSeats],
    transferSnacks: transfer.transferSnacks,
    createdAt: transfer.createdAt.toISOString(),
  }),
);

export type TransferDetailResponse = z.output<
  typeof TransferDetailResponseSchema
>;

export const TransferDecisionResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
});

export type TransferDecisionResponse = z.output<
  typeof TransferDecisionResponseSchema
>;
