export interface GatewayRefundRequest {
  /** Original order id: providers key a refund off the charge, not the refund. */
  orderId: string;
  providerTransactionId: string;
  /** Provider-side idempotency for the refund itself. */
  requestId: string;
  amount: number;
  description: string;
  /**
   * Provider-native handles stored on the charge, for refund APIs that key
   * off more than the order id. VNPay: the original `vnp_TransactionNo` and
   * `vnp_TransactionDate` (raw strings captured at settle) plus the original
   * charge amount, which picks the full (`02`) vs partial (`03`) refund
   * type. Other gateways ignore this.
   */
  providerRefs?: {
    transactionNo?: string | null;
    transactionDate?: string | null;
    originalAmount?: number | null;
  };
}
