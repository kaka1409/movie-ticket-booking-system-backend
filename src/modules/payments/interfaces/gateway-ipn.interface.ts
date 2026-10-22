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
  /** Persisted verbatim for audit; never logged in full. */
  raw: Record<string, unknown>;
}
