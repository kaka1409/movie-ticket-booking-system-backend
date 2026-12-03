import type { Prisma } from 'src/generated/prisma/client';

/**
 * Join the admin reconciliation table needs: the deal it belongs to
 * (transfer + booking owner) and the incoming charge that triggered the
 * obligation. Submitter PII is included — this surface is admin-only.
 */
export const ADMIN_RECONCILIATION_INCLUDE = {
  transfer: {
    select: {
      id: true,
      status: true,
      ticketId: true,
      amount: true,
      recipient: { select: { id: true, fullname: true, email: true } },
    },
  },
  booking: {
    select: {
      id: true,
      status: true,
      user: { select: { id: true, fullname: true, email: true } },
    },
  },
  payment: {
    select: {
      id: true,
      method: true,
      amount: true,
      transactionRef: true,
    },
  },
} satisfies Prisma.SettlementReconciliationInclude;

export type AdminReconciliationRow = Prisma.SettlementReconciliationGetPayload<{
  include: typeof ADMIN_RECONCILIATION_INCLUDE;
}>;

/**
 * Reconciliation row + join → the admin wire shape. Decimals become numbers
 * and `fullname` is exposed as `name` (same rename as the user schema); the
 * zod response schema is the final gate.
 */
export function toAdminReconciliation(row: AdminReconciliationRow) {
  return {
    id: row.id,
    reason: row.reason,
    status: row.status,
    resolutionNote: row.resolutionNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    resolvedAt: row.resolvedAt,
    transfer: {
      id: row.transfer.id,
      status: row.transfer.status,
      ticketId: row.transfer.ticketId,
      amount: Number(row.transfer.amount),
      recipient: {
        id: row.transfer.recipient.id,
        name: row.transfer.recipient.fullname,
        email: row.transfer.recipient.email,
      },
    },
    booking: {
      id: row.booking.id,
      status: row.booking.status,
      user: {
        id: row.booking.user.id,
        name: row.booking.user.fullname,
        email: row.booking.user.email,
      },
    },
    payment: {
      id: row.payment.id,
      method: row.payment.method,
      amount: Number(row.payment.amount),
      transactionRef: row.payment.transactionRef,
    },
  };
}
