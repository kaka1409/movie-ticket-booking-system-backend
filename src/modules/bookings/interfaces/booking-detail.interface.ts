import type { BookingRefund } from './booking-refund.interface';

export interface BookingDetail {
  id: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  expiresAt: string | null;
  transactionRef: string | null;
  payment: {
    method: string;
    status: string;
    reason: string | null;
  } | null;
  showtime: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    format: string;
    movie: {
      id: string;
      title: string;
      slug: string;
      posterUrl: string | null;
      duration: number | null;
      ageRating: string | null;
    };
    cinema: { id: string; name: string; address: string };
    room: { id: string; name: string; nameVi: string | null };
  };
  seats: { id: string; label: string; type: string; price: number }[];
  combos: { id: string; name: string; quantity: number; price: number }[];
  foods: { id: string; name: string; quantity: number; price: number }[];
  contact: { name: string; email: string; phone: string } | null;
  /**
   * Every refund recorded against this booking's payments (booking charges
   * and transfer charges alike), newest first. Empty while no refund exists.
   */
  refunds: BookingRefund[];
}
