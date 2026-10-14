/** Static catalog, no DB table (§4.5). ids stable (FE round-trips them); display strings resolve per ?lang=. */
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

/** Row-per-attempt (bookingId not unique: attempts + modification top-ups) — kind answers "which payment actually paid". */
export const PAYMENT_KINDS = [
  'booking',
  'modification_topup',
  'modification_refund',
] as const;

export type PaymentKind = (typeof PAYMENT_KINDS)[number];
