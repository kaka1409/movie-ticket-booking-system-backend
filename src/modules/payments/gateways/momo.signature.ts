import * as crypto from 'crypto';

/**
 * Every surface MoMo signs, with the **exact** field order of its raw string.
 *
 * Three rules, each of which silently breaks a signature when ignored:
 * 1. Never sort a payload generically — `accessKey` is signed but is not part of
 *    the request body, while `partnerName`, `storeId`, `lang`, `autoCapture`
 *    and `orderGroupId` are in the body but are **not** signed.
 * 2. Optional fields still emit an empty `key=` segment (`extraData`,
 *    `description`): dropping the segment changes the digest.
 * 3. The template is per endpoint, not global.
 */
export type MomoSignatureTarget =
  | 'create'
  | 'createResponse'
  | 'ipn'
  | 'query'
  | 'refund';

export const MOMO_SIGNATURE_FIELDS: Record<
  MomoSignatureTarget,
  readonly string[]
> = {
  create: [
    'accessKey',
    'amount',
    'extraData',
    'ipnUrl',
    'orderId',
    'orderInfo',
    'partnerCode',
    'redirectUrl',
    'requestId',
    'requestType',
  ],
  /** Verifying MoMo's answer to `create` — it signs the handle it hands back. */
  createResponse: [
    'accessKey',
    'amount',
    'message',
    'orderId',
    'partnerCode',
    'payUrl',
    'requestId',
    'responseTime',
    'resultCode',
  ],
  ipn: [
    'accessKey',
    'amount',
    'extraData',
    'message',
    'orderId',
    'orderInfo',
    'orderType',
    'partnerCode',
    'payType',
    'requestId',
    'responseTime',
    'resultCode',
    'transId',
  ],
  query: ['accessKey', 'orderId', 'partnerCode', 'requestId'],
  refund: [
    'accessKey',
    'amount',
    'description',
    'orderId',
    'partnerCode',
    'requestId',
    'transId',
  ],
};

/**
 * `key1=value1&key2=value2...` in the template's order, values used verbatim
 * (no URL encoding — MoMo hashes the raw strings).
 */
export function buildMomoRawSignature(
  target: MomoSignatureTarget,
  values: Record<string, string | number>,
): string {
  return MOMO_SIGNATURE_FIELDS[target]
    .map((field) => {
      const value = values[field];
      if (value === undefined) {
        throw new Error(
          `MoMo ${target} signature needs "${field}" (missing would change the digest)`,
        );
      }
      return `${field}=${String(value)}`;
    })
    .join('&');
}

/** Hex HMAC-SHA256 — MoMo's only algorithm on the AIOv2 surface. */
export function signMomo(raw: string, secretKey: string): string {
  return crypto.createHmac('sha256', secretKey).update(raw).digest('hex');
}

/** Constant-time compare; a malformed provided value never verifies. */
export function verifyMomoSignature(
  raw: string,
  providedSignature: string,
  secretKey: string,
): boolean {
  const expected = Buffer.from(signMomo(raw, secretKey), 'utf8');
  const provided = Buffer.from(providedSignature, 'utf8');
  return (
    provided.length === expected.length &&
    crypto.timingSafeEqual(provided, expected)
  );
}
