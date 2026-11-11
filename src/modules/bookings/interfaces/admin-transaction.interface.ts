/** One row of the admin transaction table: the booking (= order) plus its payment and ticket state. */
export interface AdminTransactionSummary {
  id: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  contact: {
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  customer: {
    id: string;
    fullname: string | null;
    email: string;
    avatarUrl: string | null;
  };
  movie: {
    id: string;
    title: string;
    slug: string;
    posterUrl: string | null;
  };
  showtime: {
    id: string;
    date: string;
    startTime: string;
    cinemaName: string;
    roomName: string;
    roomNameVi: string | null;
  };
  seatCount: number;
  payment: {
    id: string;
    method: string;
    status: string;
    reason: string | null;
    transactionRef: string | null;
    paidAt: string | null;
  } | null;
  ticket: {
    id: string;
    status: string;
    usedAt: string | null;
  } | null;
}
