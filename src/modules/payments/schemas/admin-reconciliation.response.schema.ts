import { z } from 'zod';
import {
  BookingStatus,
  PaymentMethod,
  SettlementReconciliationStatus,
  TransferStatus,
} from 'src/generated/prisma/client';

/**
 * Admin settlement-reconciliation row: the unresolved money obligation plus
 * the transfer/booking/charge context an operator needs to settle it by
 * hand. Payer PII is included — this surface is admin-only.
 */
export const AdminReconciliationResponseSchema = z.object({
  id: z.string(),
  reason: z.string(),
  status: z.enum(SettlementReconciliationStatus),
  resolutionNote: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  resolvedAt: z.date().nullable(),
  transfer: z.object({
    id: z.string(),
    status: z.enum(TransferStatus),
    ticketId: z.string(),
    amount: z.number(),
    recipient: z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    }),
  }),
  booking: z.object({
    id: z.string(),
    status: z.enum(BookingStatus),
    user: z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    }),
  }),
  payment: z.object({
    id: z.string(),
    method: z.enum(PaymentMethod),
    amount: z.number(),
    transactionRef: z.string().nullable(),
  }),
});

export type AdminReconciliationResponse = z.infer<
  typeof AdminReconciliationResponseSchema
>;
