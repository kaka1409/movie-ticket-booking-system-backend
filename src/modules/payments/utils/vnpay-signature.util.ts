import * as crypto from 'crypto';

/**
 * VNPay checksum (HMAC-SHA512) shared by the pay URL, the return URL and the
 * IPN. Three rules, each of which silently breaks a signature when ignored:
 * 1. Only `vnp_*` parameters participate; `vnp_SecureHash` and
 *    `vnp_SecureHashType` are always excluded — the hash type is implied.
 * 2. Parameters sort alphabetically by key before joining.
 * 3. Values are URL-encoded with `encodeURIComponent` and `%20` becomes `+`
 *    (the encoding VNPay's own samples produce); the secret is the HMAC key,
 *    it is NOT appended to the data.
 */
const SIGN_EXCLUDED = new Set(['vnp_SecureHash', 'vnp_SecureHashType']);

function encodeVnpayValue(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

/**
 * `key=value&...` over the sorted `vnp_*` params. Non-string values are
 * dropped: a webhook param arriving as an array cannot have been part of the
 * signature VNPay computed, so excluding it fails closed.
 */
export function buildVnpaySignData(params: Record<string, unknown>): string {
  return Object.keys(params)
    .filter(
      (key) =>
        key.startsWith('vnp_') &&
        !SIGN_EXCLUDED.has(key) &&
        typeof params[key] === 'string',
    )
    .sort()
    .map((key) => `${key}=${encodeVnpayValue(params[key] as string)}`)
    .join('&');
}

/** Lowercase hex — the casing VNPay's own payment URLs show. */
export function signVnpay(raw: string, hashSecret: string): string {
  return crypto
    .createHmac('sha512', hashSecret)
    .update(raw, 'utf8')
    .digest('hex');
}

/** Constant-time compare; a malformed provided value never verifies. */
export function verifyVnpaySignature(
  raw: string,
  providedSignature: string,
  hashSecret: string,
): boolean {
  const expected = Buffer.from(signVnpay(raw, hashSecret), 'utf8');
  const provided = Buffer.from(providedSignature.trim().toLowerCase(), 'utf8');
  return (
    provided.length === expected.length &&
    crypto.timingSafeEqual(provided, expected)
  );
}
