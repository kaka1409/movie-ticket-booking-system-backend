/** One row of the admin ticket table: entitlement + owner/buyer + showtime context. */
export interface AdminTicketSummary {
  id: string;
  status: string;
  issuedAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  owner: {
    id: string;
    fullname: string | null;
    email: string;
  };
  buyer: {
    id: string;
    fullname: string | null;
    email: string;
  };
  booking: {
    id: string;
    status: string;
    totalPrice: number;
  };
  showtime: {
    id: string;
    date: string;
    startTime: string;
    movie: {
      id: string;
      title: string;
      slug: string;
      posterUrl: string | null;
    };
    cinemaName: string;
    roomName: string;
  };
  seatCount: number;
  hasOpenTransfer: boolean;
}
