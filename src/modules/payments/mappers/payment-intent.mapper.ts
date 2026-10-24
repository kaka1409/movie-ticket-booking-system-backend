import type { PaymentIntent } from '../interfaces/payment-intent.interface';
import type { PaymentIntentSource } from '../interfaces/payment-intent-source.interface';
import type { PaymentIntentKind } from '../types/payment-intent-kind.type';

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
    transferId: payment.transferId,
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
