import type {
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
} from 'src/generated/prisma/client';
import type { PaymentIntentKind } from '../types/payment-intent-kind.type';

/** Wire shape of a payment attempt (GET /payments/:bookingId/intent). */
export interface PaymentIntent {
  paymentId: string;
  /** The order the charge settles: the booking, or the ticket's booking when
   * it pays for a transfer (`transferId` then names the deal). */
  bookingId: string;
  transferId: string | null;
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
