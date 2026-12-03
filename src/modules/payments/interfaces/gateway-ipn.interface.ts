import type { PaymentFailReason } from 'src/generated/prisma/client';
import type { GatewayIpnOutcome } from '../types/gateway-ipn-outcome.type';

export interface GatewayIpn {
  orderId: string;
  providerTransactionId: string;
  amount: number;
  outcome: GatewayIpnOutcome;
  /** Set only with `outcome: 'failure'`. */
  failReason: PaymentFailReason | null;
  /** Provider clock, when it reports one. */
  occurredAt: Date | null;
  /**
   * Provider-native handles a later refund needs, kept exactly as the
   * provider sent them. VNPay populates this with `vnp_TransactionNo` and
   * the transaction datetime (`vnp_PayDate`, falling back to
   * `vnp_TransactionDate`); gateways whose refund keys off
   * `providerTransactionId` alone leave it unset.
   */
  refundHandles?: {
    transactionNo: string | null;
    transactionDate: string | null;
  };
  /** Persisted verbatim for audit; never logged in full. */
  raw: Record<string, unknown>;
}
