import type { Prisma } from 'src/generated/prisma/client';

/**
 * Join the admin refund table needs: the charge the refund reverses (method,
 * amount, order reference) and the booking's owner for the customer column.
 */
export const ADMIN_REFUND_INCLUDE = {
  payment: {
    select: {
      id: true,
      method: true,
      amount: true,
      transactionRef: true,
      kind: true,
      booking: {
        select: {
          id: true,
          status: true,
          user: { select: { id: true, fullname: true, email: true } },
        },
      },
      // For `kind='transfer'` the payer is the deal's recipient, not the
      // booking owner — surface them so the customer column stays honest.
      transfer: {
        select: {
          recipient: { select: { id: true, fullname: true, email: true } },
        },
      },
    },
  },
} satisfies Prisma.RefundInclude;

export type AdminRefundRow = Prisma.RefundGetPayload<{
  include: typeof ADMIN_REFUND_INCLUDE;
}>;

/**
 * Refund row + join → the admin wire shape. Decimals become numbers and the
 * user's `fullname` is exposed as `name` (same rename as the public user
 * schema); the zod response schema is the final gate.
 */
export function toAdminRefund(row: AdminRefundRow) {
  return {
    id: row.id,
    paymentId: row.paymentId,
    amount: Number(row.amount),
    status: row.status,
    reason: row.reason,
    attempts: row.attempts,
    providerRequestId: row.providerRequestId,
    providerRefundId: row.providerRefundId,
    failureReason: row.failureReason,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    payment: {
      id: row.payment.id,
      method: row.payment.method,
      amount: Number(row.payment.amount),
      transactionRef: row.payment.transactionRef,
      kind: row.payment.kind,
      // Payer for transfer charges; null for every other kind.
      transferRecipient:
        row.payment.kind === 'transfer' && row.payment.transfer
          ? {
              id: row.payment.transfer.recipient.id,
              name: row.payment.transfer.recipient.fullname,
              email: row.payment.transfer.recipient.email,
            }
          : null,
      booking: {
        id: row.payment.booking.id,
        status: row.payment.booking.status,
        user: {
          id: row.payment.booking.user.id,
          name: row.payment.booking.user.fullname,
          email: row.payment.booking.user.email,
        },
      },
    },
  };
}
