import type { PaymentFailReason } from 'src/generated/prisma/client';

export interface GatewayStatus {
  orderId: string;
  providerTransactionId: string | null;
  amount: number | null;
  succeeded: boolean;
  failReason: PaymentFailReason | null;
}
