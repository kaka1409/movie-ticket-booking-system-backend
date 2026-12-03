import type { JsonRecord } from 'src/common/types/json-record.type';

/**
 * Checksums for VNPay's `merchant_webapi` surface (`querydr`/`refund` on
 * `…/merchant_webapi/api/transaction`). This is a DIFFERENT scheme from the
 * pay URL / IPN: instead of sorted `key=value` pairs it is a fixed-order
 * list of raw values joined by `|` — no URL-encoding, no `vnp_` prefix
 * filtering, and the secret is still the HMAC-SHA512 key (`signVnpay` /
 * `verifyVnpaySignature` from `vnpay-signature.util.ts` do the hashing).
 *
 * Field order is contractual: VNPay documents it verbatim and any reorder
 * silently breaks the signature.
 */

/**
 * Refund request sign data, in the documented order:
 * `vnp_RequestId|vnp_Version|vnp_Command|vnp_TmnCode|vnp_TransactionType|
 *  vnp_TxnRef|vnp_Amount|vnp_TransactionNo|vnp_TransactionDate|vnp_CreateBy|
 *  vnp_CreateDate|vnp_IpAddr|vnp_OrderInfo`
 */
export function buildVnpayRefundRequestSignData(params: {
  vnp_RequestId: string;
  vnp_Version: string;
  vnp_Command: string;
  vnp_TmnCode: string;
  vnp_TransactionType: string;
  vnp_TxnRef: string;
  vnp_Amount: string;
  vnp_OrderInfo: string;
  vnp_TransactionNo: string;
  vnp_TransactionDate: string;
  vnp_CreateBy: string;
  vnp_CreateDate: string;
  vnp_IpAddr: string;
}): string {
  return [
    params.vnp_RequestId,
    params.vnp_Version,
    params.vnp_Command,
    params.vnp_TmnCode,
    params.vnp_TransactionType,
    params.vnp_TxnRef,
    params.vnp_Amount,
    params.vnp_TransactionNo,
    params.vnp_TransactionDate,
    params.vnp_CreateBy,
    params.vnp_CreateDate,
    params.vnp_IpAddr,
    params.vnp_OrderInfo,
  ].join('|');
}

/**
 * Response sign data shared by `querydr` and `refund` replies, in the
 * documented order:
 * `vnp_ResponseId|vnp_Command|vnp_ResponseCode|vnp_Message|vnp_TmnCode|
 *  vnp_TxnRef|vnp_Amount|vnp_BankCode|vnp_PayDate|vnp_TransactionNo|
 *  vnp_TransactionType|vnp_TransactionStatus|vnp_OrderInfo|
 *  vnp_PromotionCode|vnp_PromotionAmount` — the two trailing promotion
 *  slots are always present (empty when VNPay omits them).
 *
 * Optional fields (`vnp_BankCode`, `vnp_PayDate`, …) join as empty strings
 * when VNPay omits them — the same `|`-separated slots, never skipped.
 */
const WEBAPI_RESPONSE_FIELDS = [
  'vnp_ResponseId',
  'vnp_Command',
  'vnp_ResponseCode',
  'vnp_Message',
  'vnp_TmnCode',
  'vnp_TxnRef',
  'vnp_Amount',
  'vnp_BankCode',
  'vnp_PayDate',
  'vnp_TransactionNo',
  'vnp_TransactionType',
  'vnp_TransactionStatus',
  'vnp_OrderInfo',
  'vnp_PromotionCode',
  'vnp_PromotionAmount',
] as const;

function responseFieldText(source: JsonRecord, key: string): string {
  const value = source[key];
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

export function buildVnpayWebapiResponseSignData(response: JsonRecord): string {
  return WEBAPI_RESPONSE_FIELDS.map((key) =>
    responseFieldText(response, key),
  ).join('|');
}
