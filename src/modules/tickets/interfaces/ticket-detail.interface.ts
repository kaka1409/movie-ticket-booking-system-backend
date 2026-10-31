import type { BookingDetail } from '../../bookings/interfaces/booking-detail.interface';
import type { TicketTransferParty } from './ticket-transfer-party.interface';

export interface TicketDetail extends BookingDetail {
  ticketId: string;
  ticketStatus: string;
  issuedAt: string;
  usedAt: string | null;
  /**
   * Which side of the ticket this payload was shaped for. An open transfer is
   * readable by its recipient (they need the movie/seats/price to decide and to
   * pay), but the credential stays owner-only until they own it. `sender` is
   * the viewer who transferred the ticket away: the entitlement is theirs no
   * longer, yet their history must stay readable.
   */
  viewerRole: 'owner' | 'recipient' | 'sender';
  /**
   * Raw credential — present only when the viewer could actually scan it:
   * owner **and** a usable ticket (`active`, not revoked). `null` for the
   * recipient of an open transfer (not theirs yet) and for every dead
   * entitlement (used / expired / refunded / cancelled / mid-transfer), so a
   * dead QR can never be rendered — the gate would reject it anyway.
   */
  qrToken: string | null;
  /**
   * `ticketId.qrToken.signature` — what the frontend renders. Optional so the
   * pure mapper stays secret-free; the service fills it in only when the mapper
   * kept `qrToken` (the frontend falls back to `qrToken` when it is absent).
   */
  qrCode?: string;
  /** Owner view — the open deal this owner sent to someone else. */
  pendingTransfer: {
    id: string;
    /** `pending` = waiting for a decision, `awaiting_payment` = the recipient
     * accepted and has a live payment window. */
    status: string;
    recipientId: string;
    recipient: TicketTransferParty;
    /** Frozen when the offer opened: the recipient pays the whole ticket. */
    amount: number;
    /** Deadline of the recipient's payment window (null until they accept). */
    paymentExpiresAt: string | null;
    createdAt: string;
  } | null;
  /** Recipient view — the open deal this viewer has to accept / pay for. */
  incomingTransfer: {
    id: string;
    status: string;
    sender: TicketTransferParty;
    amount: number;
    paymentExpiresAt: string | null;
    createdAt: string;
  } | null;
  /**
   * Sender view — the settled deal that moved this ticket out of the viewer's
   * account. `transferredAt` is the settle write; a future job that touches an
   * `accepted` row would make this a stored `accepted_at` column instead.
   */
  transferredAway: {
    id: string;
    recipient: TicketTransferParty;
    amount: number;
    transferredAt: string;
  } | null;
}
