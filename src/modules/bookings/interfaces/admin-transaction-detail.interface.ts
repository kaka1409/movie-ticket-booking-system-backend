/** Admin transaction detail — booking core + every payment/refund + ticket metadata. */
export interface AdminTransactionDetail {
  id: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  expiresAt: string | null;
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
    cinema: {
      id: string;
      name: string;
      address: string;
    };
    room: {
      id: string;
      name: string;
      nameVi: string | null;
    };
  };
  seats: {
    id: string;
    label: string;
    type: string;
    price: number;
  }[];
  combos: {
    id: string;
    name: string;
    quantity: number;
    price: number;
  }[];
  foods: {
    id: string;
    name: string;
    quantity: number;
    price: number;
  }[];
  payments: {
    id: string;
    kind: string;
    method: string;
    status: string;
    reason: string | null;
    amount: number;
    transactionRef: string | null;
    providerTransactionId: string | null;
    paidAt: string | null;
    expiresAt: string | null;
    createdAt: string;
    refunds: {
      id: string;
      amount: number;
      status: string;
      reason: string | null;
      createdAt: string;
    }[];
  }[];
  ticket: {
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
    transfers: {
      id: string;
      status: string;
      amount: number;
      paymentExpiresAt: string | null;
      createdAt: string;
      senderId: string;
      recipientId: string;
    }[];
  } | null;
}
