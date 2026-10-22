import type { PaymentFailReason } from 'src/generated/prisma/client';
import type { GatewayIpnOutcome } from '../types/gateway-ipn-outcome.type';

/**
 * Codes that mean "not decided yet": waiting for the user (`1000`), waiting to
 * be captured (`8000`) or authorised for a two-step capture (`9000`).
 */
const INTERMEDIATE_CODES = new Set([1000, 8000, 9000]);

/** Terminal refusals MoMo documents. Anything else is not a decline. */
const FAILURE_REASONS: Record<number, PaymentFailReason> = {
  1001: 'insufficient_funds',
  1002: 'payment_declined',
  1003: 'user_cancelled',
  1004: 'expired_card',
  1005: 'payment_declined',
  1006: 'payment_declined',
  1007: 'network_error',
  1017: 'user_cancelled',
};

export function resolveMomoFailReason(resultCode: number): PaymentFailReason {
  return FAILURE_REASONS[resultCode] ?? 'gateway_error';
}

export function isKnownMomoFailure(resultCode: number): boolean {
  return resultCode in FAILURE_REASONS;
}

/** True for the codes MoMo documents as "not decided yet". */
export function isIntermediateMomoCode(resultCode: number): boolean {
  return INTERMEDIATE_CODES.has(resultCode);
}

/**
 * A webhook says "success", "refused", or nothing we can act on yet. Unknown
 * codes are treated as undecided on purpose: recording a decline for a charge
 * the provider may have captured would lose money silently.
 */
export function resolveMomoIpnOutcome(resultCode: number): GatewayIpnOutcome {
  if (resultCode === 0) return 'success';
  if (INTERMEDIATE_CODES.has(resultCode)) return 'pending';
  return isKnownMomoFailure(resultCode) ? 'failure' : 'pending';
}
