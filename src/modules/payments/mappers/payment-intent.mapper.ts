import type {
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
} from 'src/generated/prisma/client';

/** How the client pays a live intent. `null` = this attempt has no handle yet. */
export type PaymentIntentKind = 'qr' | 'redirect';

export interface PaymentIntentSource {
  id: string;
  bookingId: string;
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

/**
 * The kind is derived from which handle the adapter returned, so a settled or
 * never-attached attempt cannot advertise a QR that would not exist.
 */
export function toPaymentIntent(payment: PaymentIntentSource): PaymentIntent {
  const kind: PaymentIntentKind | null = payment.qrPayload
    ? 'qr'
    : payment.payUrl
      ? 'redirect'
      : null;

  return {
    paymentId: payment.id,
    bookingId: payment.bookingId,
    method: payment.method,
    status: payment.status,
    amount: Number(payment.amount),
    reason: payment.reason,
    transactionRef: payment.transactionRef,
    kind,
    qrPayload: payment.qrPayload,
    deeplink: payment.deeplink,
    payUrl: payment.payUrl,
    expiresAt: payment.expiresAt?.toISOString() ?? null,
  };
}
