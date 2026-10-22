export interface GatewayRefund {
  succeeded: boolean;
  providerRefundId: string | null;
  failureReason: string | null;
}
