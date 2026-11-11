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
    avatarUrl: string | null;
  };
  buyer: {
    id: string;
    fullname: string | null;
    email: string;
    avatarUrl: string | null;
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
    roomNameVi: string | null;
  };
  seatCount: number;
  hasOpenTransfer: boolean;
}
