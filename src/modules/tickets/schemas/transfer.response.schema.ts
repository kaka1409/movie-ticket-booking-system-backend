import { z } from 'zod';

const TransferDetailRowSchema = z.object({
  id: z.string(),
  status: z.string(),
  recipientId: z.string(),
  seats: z.array(z.object({ seatId: z.string() })),
  transferSnacks: z.boolean(),
  createdAt: z.date(),
});

export const TransferDetailResponseSchema = TransferDetailRowSchema.transform(
  (transfer) => ({
    id: transfer.id,
    status: transfer.status,
    recipientId: transfer.recipientId,
    seatIds: transfer.seats.map((seat) => seat.seatId),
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
