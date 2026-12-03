export interface TicketSummary {
  ticketId: string;
  bookingId: string;
  ticketStatus: string;
  movieTitle: string;
  movieSlug: string;
  posterUrl: string | null;
  cinemaName: string;
  roomName: string;
  roomNameVi: string | null;
  showtimeDate: string;
  showtimeStart: string;
  showtimeEnd: string;
  /** Screening format (2D/IMAX/4DX) — lives on the showtime, not the movie:
   * one film plays in several formats across its showtimes. */
  format: string;
  seatLabels: string[];
  seatCount: number;
  totalPrice: number;
  /**
   * Badge data for the list card — the open transfer this ticket is currently
   * in (≤1 by the partial unique index), `null` when the ticket is free.
   */
  pendingTransfer: { id: string; recipientName: string } | null;
  /**
   * Provenance of a **settled** transfer the viewer is party to: a ticket of
   * mine that left for someone (`sent` — it only shows up in my past list once
   * ownership moved) or one I received from someone (`received`). `null` when
   * this ticket was never transferred for the viewer.
   */
  transfer: {
    direction: 'sent' | 'received';
    counterpartyName: string;
  } | null;
  /**
   * Surfaced refund on the settlement payment(s) the viewer paid for this
   * ticket: the unresolved one (`pending`/`processing`/`failed`) when one
   * exists, else the most recent refund of any status. Both `null` when the
   * ticket never had a refund.
   */
  refundStatus: 'pending' | 'processing' | 'failed' | 'succeeded' | null;
  refundAmount: number | null;
  /**
   * The open money obligation — populated only on the `processing` bucket
   * (everywhere else it is structurally `null`, because upcoming/past rows
   * have no unresolved refund and no live payment window by definition).
   */
  obligation: {
    kind: 'refund' | 'transfer_payment' | 'transfer_offer';
    direction: 'sent' | 'received';
    amount: number;
    refundStatus?: 'pending' | 'processing' | 'failed';
  } | null;
}
