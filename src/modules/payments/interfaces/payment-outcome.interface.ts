import type { BookingStatus } from 'src/generated/prisma/client';
import type { PaymentSettlement } from '../types/payment-settlement.type';

export interface PaymentOutcome {
  settlement: PaymentSettlement;
  paymentId: string;
  refundId: string | null;
  ticketId: string | null;
  /** Set when the charge paid for a transfer instead of an order. */
  transferId: string | null;
  bookingStatus: BookingStatus;
}
