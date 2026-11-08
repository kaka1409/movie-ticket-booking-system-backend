/** Payment attempts per method+status inside a created-at window. */
export interface PaymentHealthRow {
  method: string;
  status: string;
  count: number;
  revenue: number;
}
