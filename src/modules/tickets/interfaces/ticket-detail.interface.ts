import type { BookingDetail } from '../../bookings/interfaces/booking-detail.interface';
import type { TicketTransferParty } from './ticket-transfer-party.interface';

export interface TicketDetail extends BookingDetail {
  ticketId: string;
  ticketStatus: string;
  issuedAt: string;
  usedAt: string | null;
  /**
   * Which side of the ticket this payload was shaped for. A pending transfer is
   * readable by its recipient (they need the movie/seats/price to decide), but
   * the credential stays owner-only until they accept.
   */
  viewerRole: 'owner' | 'recipient';
  /**
   * Raw credential — present only when the viewer could actually scan it:
   * owner **and** a usable ticket (`active`, not revoked). `null` for a pending
   * recipient (not theirs yet) and for every dead entitlement (used / expired /
   * refunded / cancelled / mid-transfer), so a dead QR can never be rendered —
   * the gate would reject it anyway.
   */
  qrToken: string | null;
  /**
   * `ticketId.qrToken.signature` — what the frontend renders. Optional so the
   * pure mapper stays secret-free; the service fills it in only when the mapper
   * kept `qrToken` (the frontend falls back to `qrToken` when it is absent).
   */
  qrCode?: string;
  /** Owner view — the open transfer this owner sent to someone else. */
  pendingTransfer: {
    id: string;
    recipientId: string;
    recipient: TicketTransferParty;
    seatIds: string[];
    transferSnacks: boolean;
    createdAt: string;
  } | null;
  /** Recipient view — the open transfer this viewer has to accept/decline. */
  incomingTransfer: {
    id: string;
    sender: TicketTransferParty;
    seatIds: string[];
    transferSnacks: boolean;
    createdAt: string;
  } | null;
}
