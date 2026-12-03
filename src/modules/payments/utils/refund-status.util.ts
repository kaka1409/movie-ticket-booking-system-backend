import { CINEMA_TIME_ZONE } from 'src/common/utils/time-zone';
import type { RefundStatusPayload } from '../types/refund-status-payload.type';

/**
 * The slice of an `EligibleRefund` row the snapshot needs. Structural so the
 * dispatch service can pass its Prisma payload without a cast.
 */
export interface RefundStatusSource {
  id: string;
  paymentId: string;
  amount: unknown;
  reason: string | null;
  payment: {
    bookingId: string;
    transactionRef: string | null;
    booking: {
      userId: string;
      ticket: { id: string } | null;
    };
  };
}

export interface RefundStatusOutcome {
  status: 'succeeded' | 'failed';
  providerRefundId?: string | null;
  failureReason?: string | null;
  completedAt?: Date | null;
}

/**
 * Refund row + terminal outcome → the `EmailMessage.payload` snapshot.
 * `userId` is deliberately NOT in the payload — it is the EmailMessage's own
 * FK (`payment.booking.userId`), so the worker's recipient join stays the
 * single source of the delivery address.
 */
export function toRefundStatusPayload(
  refund: RefundStatusSource,
  outcome: RefundStatusOutcome,
  occurredAt: Date,
): RefundStatusPayload {
  return {
    refundId: refund.id,
    paymentId: refund.paymentId,
    bookingId: refund.payment.bookingId,
    ticketId: refund.payment.booking.ticket?.id ?? null,
    amount: Math.round(Number(refund.amount)),
    outcome: outcome.status,
    reason: refund.reason,
    failureReason: outcome.failureReason ?? null,
    providerRefundId: outcome.providerRefundId ?? null,
    transactionRef: refund.payment.transactionRef,
    occurredAt: (outcome.completedAt ?? occurredAt).toISOString(),
  };
}

/**
 * Runtime guard for `EmailMessage.payload` (a `Json` column — no schema
 * enforcement). Returns the payload only when every field the template
 * needs is present with the right primitive shape; anything else is a
 * corrupt row the worker must fail, not guess at.
 */
export function parseRefundStatusPayload(
  value: unknown,
): RefundStatusPayload | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const payload = value as Record<string, unknown>;
  const nullableString = (field: unknown) =>
    field === null || typeof field === 'string';
  if (
    typeof payload.refundId !== 'string' ||
    typeof payload.paymentId !== 'string' ||
    typeof payload.bookingId !== 'string' ||
    !nullableString(payload.ticketId) ||
    typeof payload.amount !== 'number' ||
    (payload.outcome !== 'succeeded' && payload.outcome !== 'failed') ||
    !nullableString(payload.reason) ||
    !nullableString(payload.failureReason) ||
    !nullableString(payload.providerRefundId) ||
    !nullableString(payload.transactionRef) ||
    typeof payload.occurredAt !== 'string' ||
    Number.isNaN(Date.parse(payload.occurredAt))
  ) {
    return null;
  }
  return payload as unknown as RefundStatusPayload;
}

/** ISO instant → 'HH:mm DD/MM/YYYY'-style vi-VN label in cinema wall clock. */
export function formatRefundOccurredAt(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: CINEMA_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).format(new Date(iso));
}
