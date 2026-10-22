export interface GatewayRefundRequest {
  /** Original order id: providers key a refund off the charge, not the refund. */
  orderId: string;
  providerTransactionId: string;
  /** Provider-side idempotency for the refund itself. */
  requestId: string;
  amount: number;
  description: string;
}
