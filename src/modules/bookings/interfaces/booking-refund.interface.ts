/**
 * One refund attempt against a payment, as exposed on booking/ticket detail.
 * `method` is the parent payment's method — Refund rows carry no method of
 * their own. `reason` is the RefundReason enum value (or null for rows
 * written before reasons were tracked).
 */
export interface BookingRefund {
  id: string;
  amount: number;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  method: string | null;
  reason: string | null;
  providerRefundId: string | null;
  createdAt: string;
  completedAt: string | null;
}
