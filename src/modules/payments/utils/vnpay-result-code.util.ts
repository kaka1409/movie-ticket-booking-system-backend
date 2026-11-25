import type { PaymentFailReason } from 'src/generated/prisma/client';
import type { GatewayIpnOutcome } from '../types/gateway-ipn-outcome.type';

/**
 * Terminal refusals VNPay documents for `vnp_ResponseCode` on the IPN/return
 * URL. Codes absent here are NOT declines — see `resolveVnpayIpnOutcome`.
 */
const FAILURE_REASONS: Record<string, PaymentFailReason> = {
  '09': 'payment_declined', // buyer's bank never enabled the service
  '10': 'payment_declined', // card/account verification failed repeatedly
  '11': 'user_cancelled', // payment window expired before the buyer paid
  '12': 'payment_declined', // card/account locked
  '13': 'payment_declined', // wrong OTP
  '24': 'user_cancelled', // buyer cancelled the transaction
  '51': 'insufficient_funds',
  '65': 'payment_declined', // exceeded the daily transaction limit
  '75': 'network_error', // the paying bank is under maintenance
  '79': 'payment_declined', // wrong payment password, too many attempts
  '99': 'gateway_error',
};

/**
 * `07` is special: VNPay *did* debit the money but flagged the transaction as
 * suspect. Recording a decline could lose money that was actually taken, and
 * recording a success could honour a charge VNPay may reverse — so it stays
 * pending until `querydr`/support resolves it.
 */
const REVIEW_CODES = new Set(['07']);

export function resolveVnpayFailReason(
  responseCode: string,
): PaymentFailReason {
  return FAILURE_REASONS[responseCode] ?? 'gateway_error';
}

export function isKnownVnpayFailure(responseCode: string): boolean {
  return responseCode in FAILURE_REASONS;
}

/** True for codes with a documented "not decided yet" meaning. */
export function isVnpayReviewCode(responseCode: string): boolean {
  return REVIEW_CODES.has(responseCode);
}

/**
 * A webhook says "success", "refused", or nothing we can act on yet. Success
 * requires BOTH `vnp_ResponseCode` and `vnp_TransactionStatus` to be `00`.
 * Unknown codes are treated as undecided on purpose: recording a decline for
 * a charge the provider may have captured would lose money silently.
 */
export function resolveVnpayIpnOutcome(
  responseCode: string,
  transactionStatus: string,
): GatewayIpnOutcome {
  if (responseCode === '00' && transactionStatus === '00') return 'success';
  if (REVIEW_CODES.has(responseCode)) return 'pending';
  return isKnownVnpayFailure(responseCode) ? 'failure' : 'pending';
}
