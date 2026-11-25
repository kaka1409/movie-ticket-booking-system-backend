/**
 * Outcome of resolving which payment settled an order/deal.
 *
 * `resolved: false` means the identity CANNOT be established — several
 * successful charges exist and no explicit `settledPaymentId` names the
 * winner. Callers must fail closed (surface an operational error, never
 * refund an arbitrary payment); timestamp order is never proof because
 * capture order and settle-commit order can differ under concurrency.
 */
export type SettlementIdentity<T> =
  { resolved: true; payment: T | null } | { resolved: false };

/**
 * Pick the settlement payment from the owner's explicit identity plus the
 * list of its successful charges.
 *
 * - Explicit `settledPaymentId` that IS one of the successful charges wins,
 *   even when later duplicates also succeeded — the duplicate already carries
 *   its own refund obligation.
 * - An explicit id that is NOT among the successful charges is corruption
 *   (the settler is always a successful capture), so it fails closed too.
 * - Without an explicit id, exactly one successful charge is provably the
 *   settler (the conditional settle write only ever matches once, and only a
 *   captured charge can win it). Zero means genuinely unpaid; two or more is
 *   ambiguous and stays unresolved for manual reconciliation.
 */
export function resolveSettlementIdentity<T extends { id: string }>(
  settledPaymentId: string | null,
  successfulPayments: readonly T[],
): SettlementIdentity<T> {
  if (settledPaymentId) {
    const payment = successfulPayments.find((p) => p.id === settledPaymentId);
    return payment ? { resolved: true, payment } : { resolved: false };
  }
  if (successfulPayments.length === 1) {
    return { resolved: true, payment: successfulPayments[0] };
  }
  if (successfulPayments.length === 0) {
    return { resolved: true, payment: null };
  }
  return { resolved: false };
}
