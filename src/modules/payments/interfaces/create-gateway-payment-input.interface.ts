export interface CreateGatewayPaymentInput {
  /** Our order id; the provider stores it and echoes it back in the webhook. */
  orderId: string;
  /** Provider-side idempotency: a retried create reuses it (one order, one charge). */
  requestId: string;
  amount: number;
  description: string;
  expiresAt: Date;
  redirectUrl: string;
  ipnUrl: string;
}
