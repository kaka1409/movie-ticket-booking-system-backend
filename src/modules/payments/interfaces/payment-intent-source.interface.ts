import type {
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
} from 'src/generated/prisma/client';

/**
 * The stored attempt, as read from Prisma. `amount` is deliberately `unknown`
 * because a `Decimal` arrives as an opaque object (never trust its shape).
 */
export interface PaymentIntentSource {
  id: string;
  bookingId: string;
  transferId: string | null;
  method: PaymentMethod;
  amount: unknown; // Prisma.Decimal | number | string
  status: PaymentStatus;
  reason: PaymentFailReason | null;
  transactionRef: string | null;
  qrPayload: string | null;
  deeplink: string | null;
  payUrl: string | null;
  expiresAt: Date | null;
}
