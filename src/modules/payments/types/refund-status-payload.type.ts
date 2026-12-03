/**
 * Durable snapshot stored on `EmailMessage.payload` when a refund reaches a
 * terminal state (`succeeded` or `failed`). Everything the worker needs is
 * captured inside the resolve transaction — it never re-queries business
 * tables, so a later edit cannot rewrite a notice already promised.
 *
 * `occurredAt` is an ISO instant; the worker formats it in the cinema time
 * zone at send time. Amounts are whole VND.
 */
export type RefundStatusPayload = {
  refundId: string;
  paymentId: string;
  bookingId: string;
  /** Ticket the refund reverses — the email's CTA target when present. */
  ticketId: string | null;
  /** Whole-VND amount reversed. */
  amount: number;
  /** Terminal outcome being mailed about. */
  outcome: 'succeeded' | 'failed';
  /** `RefundReason` wire code, or null when the row carries none. */
  reason: string | null;
  failureReason: string | null;
  providerRefundId: string | null;
  /** Human-facing order reference (the payment's `PS-…` transaction ref). */
  transactionRef: string | null;
  /** ISO instant the refund reached its terminal state. */
  occurredAt: string;
};
