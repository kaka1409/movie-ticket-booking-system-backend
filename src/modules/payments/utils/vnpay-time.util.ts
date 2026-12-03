/**
 * VNPay reports wall-clock times as `yyyyMMddHHmmss` in GMT+7 — Vietnam has
 * no DST, so the offset is a constant and a plain shift is exact (the same
 * trick VNPay's own integration samples use).
 */
const VNPAY_OFFSET_MS = 7 * 60 * 60 * 1000;
const VNPAY_DATE_REGEX = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/;

/** `Date` instant -> `yyyyMMddHHmmss` as VNPay expects it (GMT+7). */
export function formatVnpayDateTime(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new Error('Cannot format an invalid date for VNPay');
  }
  return new Date(date.getTime() + VNPAY_OFFSET_MS)
    .toISOString()
    .replace(/[-:T]/g, '')
    .slice(0, 14);
}

/** `yyyyMMddHHmmss` GMT+7 -> `Date` instant. Null on anything unparseable. */
export function parseVnpayDateTime(
  text: string | null | undefined,
): Date | null {
  if (!text) return null;
  const match = VNPAY_DATE_REGEX.exec(text);
  if (!match) return null;

  const [, year, month, day, hours, minutes, seconds] = match.map(Number);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hours > 23 ||
    minutes > 59 ||
    seconds > 59
  ) {
    return null;
  }

  const asUtc = Date.UTC(year, month - 1, day, hours, minutes, seconds);
  return new Date(asUtc - VNPAY_OFFSET_MS);
}

/**
 * The refund/querydr API wants the ORIGINAL pay request's `vnp_CreateDate`
 * (docs: "giống vnp_CreateDate của vnp_Command=pay"). We embed that exact
 * value in the signed pay URL persisted on the payment row, so reading it
 * back is precise — no clock math, no guessing. Null when the URL is absent,
 * unparseable, or the param is not a `yyyyMMddHHmmss` stamp.
 */
export function readVnpayCreateDate(
  payUrl: string | null | undefined,
): string | null {
  if (!payUrl) return null;
  try {
    const value = new URL(payUrl).searchParams.get('vnp_CreateDate');
    return value && /^\d{14}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}
