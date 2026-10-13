/**
 * Static payment-method catalog (no DB table) — contract §4.5.
 * `id` values are stable: the frontend maps them to display names/images
 * and sends them back in `POST /bookings` and `POST /payments/:bookingId/pay`.
 * Display strings resolve per `?lang=` (see `PaymentsService`).
 */
export const PAYMENT_METHODS = [
  {
    id: 'vnpay',
    name: { en: 'VNPAY', vn: 'VNPAY' },
    description: { en: 'Bank Transfer', vn: 'Chuyển khoản ngân hàng' },
  },
  {
    id: 'momo',
    name: { en: 'MoMo E-Wallet', vn: 'Ví MoMo' },
    description: { en: 'Fast & Secure', vn: 'Nhanh & an toàn' },
  },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id'];

export const PAYMENT_METHOD_IDS: PaymentMethodId[] = PAYMENT_METHODS.map(
  (method) => method.id,
);

/**
 * Why a payment row exists. `booking.bookingId` has no unique constraint, so a
 * booking collects one row per attempt plus one per later modification — without
 * `kind` there is no way to answer "which payment actually paid for this".
 */
export const PAYMENT_KINDS = [
  'booking',
  'modification_topup',
  'modification_refund',
] as const;

export type PaymentKind = (typeof PAYMENT_KINDS)[number];
