import { z } from 'zod';
import {
  BookingStatus,
  PaymentKind,
  PaymentMethod,
  RefundReason,
  RefundStatus,
} from 'src/generated/prisma/client';

/**
 * Admin refund row: the obligation plus the charge it reverses and the
 * booking's owner. Submitter PII is included — this surface is admin-only.
 */
export const AdminRefundResponseSchema = z.object({
  id: z.string(),
  paymentId: z.string(),
  amount: z.number(),
  status: z.enum(RefundStatus),
  reason: z.enum(RefundReason).nullable(),
  attempts: z.number().int(),
  providerRequestId: z.string().nullable(),
  providerRefundId: z.string().nullable(),
  failureReason: z.string().nullable(),
  completedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  payment: z.object({
    id: z.string(),
    method: z.enum(PaymentMethod),
    amount: z.number(),
    transactionRef: z.string().nullable(),
    kind: z.enum(PaymentKind),
    // Payer for `kind='transfer'` charges (the deal's recipient); null
    // otherwise — the booking owner is not who paid a transfer charge.
    transferRecipient: z
      .object({
        id: z.string(),
        name: z.string(),
        email: z.string(),
      })
      .nullable(),
    booking: z.object({
      id: z.string(),
      status: z.enum(BookingStatus),
      user: z.object({
        id: z.string(),
        name: z.string(),
        email: z.string(),
      }),
    }),
  }),
});

export type AdminRefundResponse = z.infer<typeof AdminRefundResponseSchema>;
