/**
 * Inputs for the refund-status template. Everything is already display-ready:
 * `amount`/`occurredAt` arrive preformatted by the caller (the worker owns
 * locale-aware money/date formatting), `reason` is the raw `RefundReason`
 * wire code (the template localizes it, unknown codes render verbatim),
 * `failureReason` is the raw provider/worker note.
 */
export interface RefundStatusParams {
  outcome: 'succeeded' | 'failed';
  amount: string;
  reason: string | null;
  failureReason: string | null;
  transactionRef: string | null;
  occurredAt: string;
  ticketUrl: string | null;
}
