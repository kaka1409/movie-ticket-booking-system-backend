import type {
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
} from 'src/generated/prisma/client';
import type { PaymentIntentKind } from '../types/payment-intent-kind.type';

/** Wire shape of a payment attempt (GET /payments/:bookingId/intent). */
export interface PaymentIntent {
  paymentId: string;
  bookingId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  reason: PaymentFailReason | null;
  transactionRef: string | null;
  kind: PaymentIntentKind | null;
  qrPayload: string | null;
  deeplink: string | null;
  payUrl: string | null;
  expiresAt: string | null;
}
