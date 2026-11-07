import type { BookingDetail } from '../../bookings/interfaces/booking-detail.interface';

/** Admin ticket detail — entitlement metadata + owner + booking core + transfers. */
export interface AdminTicketDetail {
  id: string;
  status: string;
  issuedAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  reminderSentAt: string | null;
  owner: {
    id: string;
    fullname: string | null;
    email: string;
  };
  booking: BookingDetail;
  transfers: {
    id: string;
    status: string;
    amount: number;
    paymentExpiresAt: string | null;
    createdAt: string;
    sender: {
      id: string;
      fullname: string | null;
      email: string;
    };
    recipient: {
      id: string;
      fullname: string | null;
      email: string;
    };
    payments: {
      id: string;
      kind: string;
      method: string;
      status: string;
      amount: number;
      transactionRef: string | null;
      paidAt: string | null;
      createdAt: string;
    }[];
  }[];
}
