/**
 * What *this call* did to the charge — the attempt's own state travels in
 * `PaymentIntent.status`, so this stays an action log, not a second status.
 *
 * `transfer_settled` / `transfer_expired` are the transfer flavours: the first
 * captured a recipient's payment and handed the ticket over, the second
 * captured money for a deal that had already closed (so it was refunded).
 */
export type PaymentSettlement =
  | 'settled'
  | 'declined'
  | 'late_success'
  | 'duplicate_charge'
  | 'transfer_settled'
  | 'transfer_expired'
  | 'no_change';
