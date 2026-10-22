/**
 * What *this call* did to the charge — the attempt's own state travels in
 * `PaymentIntent.status`, so this stays an action log, not a second status.
 */
export type PaymentSettlement =
  'settled' | 'declined' | 'late_success' | 'duplicate_charge' | 'no_change';
