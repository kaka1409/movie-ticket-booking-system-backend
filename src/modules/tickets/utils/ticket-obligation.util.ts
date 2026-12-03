import type { Prisma } from 'src/generated/prisma/client';
import { resolveSettlementIdentity } from 'src/common/utils/settlement-identity.util';
import { getShowtimeEnd } from 'src/common/utils/showtime-time';
import { OPEN_TRANSFER_STATUSES } from '../constants';

/**
 * Refund states that still represent an open money obligation. `failed` is
 * NOT resolved — it needs a human — so it keeps the ticket in `processing`.
 * `succeeded` (or no refund row at all) is resolved.
 */
export const UNRESOLVED_REFUND_STATUSES = [
  'pending',
  'processing',
  'failed',
] as const;

export type UnresolvedRefundStatus =
  (typeof UNRESOLVED_REFUND_STATUSES)[number];

/** Structural rows — satisfied by the Prisma payloads the mappers receive. */
export interface TicketObligationRefundRow {
  id: string;
  amount: Prisma.Decimal | number;
  status: string;
  createdAt: Date;
}

export interface TicketObligationPaymentRow {
  id: string;
  kind: string;
  status: string;
  transferId: string | null;
  refunds: TicketObligationRefundRow[];
}

export interface TicketObligationTransferRow {
  id: string;
  status: string;
  senderId: string;
  recipientId: string;
  amount: Prisma.Decimal | number;
  settledPaymentId?: string | null;
}

export interface TicketObligationRow {
  id: string;
  ownerId: string;
  status: string;
  booking: {
    id: string;
    userId: string;
    status: string;
    settledPaymentId?: string | null;
    payments: TicketObligationPaymentRow[];
    showtime: { date: Date; startTime: Date; endTime: Date };
  };
  transfers: TicketObligationTransferRow[];
}

/** What the processing card needs to say about the open obligation. */
export interface TicketObligation {
  kind: 'refund' | 'transfer_payment' | 'transfer_offer';
  /**
   * Provenance of the obligation, mirroring `TicketSummary.transfer.direction`:
   * `sent` = it hangs on a ticket the viewer transferred away; `received` =
   * it hangs on a ticket the viewer owns (bought or received).
   */
  direction: 'sent' | 'received';
  amount: number;
  /** Present only for `kind: 'refund'`. */
  refundStatus?: UnresolvedRefundStatus;
}

export interface TicketMoneyState {
  /** Surfaced refund: the unresolved one if any, else the most recent. */
  refundStatus: string | null;
  refundAmount: number | null;
  obligation: TicketObligation | null;
}

export type TicketBucket = 'upcoming' | 'processing' | 'past';

interface VisibleRefund {
  status: string;
  amount: number;
  createdAt: Date;
}

/**
 * The payment ids that count as "the settlement payment" for one side of the
 * deal. `resolveSettlementIdentity` decides: explicit settler wins, exactly
 * one success is provable, zero means unpaid, several without a settler is
 * ambiguous. For READ visibility (unlike refund creation, which fails
 * closed) an ambiguous identity falls back to every successful charge —
 * refund rows on any of them are real obligations, and hiding them would
 * strand money silently.
 */
function settlementPaymentIds(
  settledPaymentId: string | null,
  successful: TicketObligationPaymentRow[],
): Set<string> {
  const identity = resolveSettlementIdentity(settledPaymentId, successful);
  if (!identity.resolved) {
    return new Set(successful.map((payment) => payment.id));
  }
  return new Set(identity.payment ? [identity.payment.id] : []);
}

function isSuccessful(payment: TicketObligationPaymentRow): boolean {
  return payment.status === 'success';
}

/**
 * Refunds on the payments THIS viewer actually paid for this ticket, newest
 * first:
 * - the booking-settlement charge, when the viewer is the booking payer
 *   (`booking.userId`) — covers both the original owner and a sender whose
 *   ticket already left (the `transfer_settlement` refund targets it);
 * - the settlement charge of every accepted transfer the viewer received —
 *   the money they paid to take the ticket.
 *
 * One batched `booking.payments` payload feeds both arms, so this stays
 * in-memory per row — no per-ticket queries.
 *
 * Generic over the row so detail mappers can reuse the same payment rows
 * (with their full refund entries) that the summary badge filters down to
 * `{status, amount, createdAt}`.
 */
export function visibleTicketPayments<T extends TicketObligationRow>(
  ticket: T,
  viewerId: string,
): T['booking']['payments'] {
  const payments = ticket.booking.payments ?? [];
  const settlementIds = new Set<string>();

  if (ticket.booking.userId === viewerId) {
    const successful = payments.filter(
      (payment) => payment.kind === 'booking' && isSuccessful(payment),
    );
    for (const id of settlementPaymentIds(
      ticket.booking.settledPaymentId ?? null,
      successful,
    )) {
      settlementIds.add(id);
    }
  }

  for (const transfer of ticket.transfers) {
    if (transfer.status !== 'accepted' || transfer.recipientId !== viewerId) {
      continue;
    }
    const successful = payments.filter(
      (payment) =>
        payment.kind === 'transfer' &&
        payment.transferId === transfer.id &&
        isSuccessful(payment),
    );
    for (const id of settlementPaymentIds(
      transfer.settledPaymentId ?? null,
      successful,
    )) {
      settlementIds.add(id);
    }
  }

  return payments.filter((payment) => settlementIds.has(payment.id));
}

/** Refunds on the payments THIS viewer actually paid for this ticket, newest
 * first — the `{status, amount, createdAt}` projection of
 * `visibleTicketPayments` used by the money-state/bucket logic. */
export function visibleTicketRefunds(
  ticket: TicketObligationRow,
  viewerId: string,
): VisibleRefund[] {
  return visibleTicketPayments(ticket, viewerId)
    .flatMap((payment) =>
      (payment.refunds ?? []).map((refund) => ({
        status: refund.status,
        amount: Number(refund.amount),
        createdAt: refund.createdAt,
      })),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

function isUnresolved(status: string): boolean {
  return (UNRESOLVED_REFUND_STATUSES as readonly string[]).includes(status);
}

/** Refund + obligation fields for a TicketSummary row. */
export function ticketMoneyState(
  ticket: TicketObligationRow,
  viewerId: string,
): TicketMoneyState {
  const refunds = visibleTicketRefunds(ticket, viewerId);
  const surfaced =
    refunds.find((refund) => isUnresolved(refund.status)) ?? refunds[0] ?? null;

  let obligation: TicketObligation | null = null;
  const unresolved = refunds.find((refund) => isUnresolved(refund.status));
  if (unresolved) {
    obligation = {
      kind: 'refund',
      direction: ticket.ownerId === viewerId ? 'received' : 'sent',
      amount: unresolved.amount,
      refundStatus: unresolved.status as UnresolvedRefundStatus,
    };
  } else {
    // Recipient accepted and has a live payment window: the deal is open but
    // no money has moved yet — the sender waits on the recipient's charge.
    const awaiting = ticket.transfers.find(
      (transfer) =>
        transfer.status === 'awaiting_payment' &&
        transfer.senderId === viewerId,
    );
    if (awaiting) {
      obligation = {
        kind: 'transfer_payment',
        direction: 'received',
        amount: Number(awaiting.amount),
      };
    } else {
      // Offer still waiting on the recipient's answer — no money window yet,
      // but the ticket's future is spoken for, so it belongs in processing.
      const pending = ticket.transfers.find(
        (transfer) =>
          transfer.status === 'pending' && transfer.senderId === viewerId,
      );
      if (pending) {
        obligation = {
          kind: 'transfer_offer',
          direction: 'sent',
          amount: Number(pending.amount),
        };
      }
    }
  }

  return {
    refundStatus: surfaced?.status ?? null,
    refundAmount: surfaced?.amount ?? null,
    obligation,
  };
}

/**
 * The three-bucket split. Precedence matters: an open money obligation wins
 * over usability, so a ticket whose refund is still in flight never shows up
 * as "upcoming" even while it looks perfectly usable.
 *
 * - `processing`: unresolved refund on a payment the viewer made for this
 *   ticket (any ticket status, owned or sent away), or an open transfer the
 *   viewer sent (`pending` offer or `awaiting_payment` deal).
 * - `upcoming`: owned + active + paid + showtime not ended + no open
 *   transfer offer.
 * - `past`: everything else — a ticket only lands here once every money
 *   obligation is resolved.
 */
export function classifyTicketBucket(
  ticket: TicketObligationRow,
  viewerId: string,
  now: Date,
): TicketBucket {
  const money = ticketMoneyState(ticket, viewerId);
  if (money.obligation) return 'processing';

  const hasOpenTransfer = ticket.transfers.some(
    (transfer) =>
      OPEN_TRANSFER_STATUSES.includes(
        transfer.status as (typeof OPEN_TRANSFER_STATUSES)[number],
      ) && transfer.senderId === viewerId,
  );
  const usable =
    ticket.ownerId === viewerId &&
    ticket.status === 'active' &&
    ticket.booking.status === 'paid' &&
    getShowtimeEnd(ticket.booking.showtime).getTime() > now.getTime() &&
    !hasOpenTransfer;

  return usable ? 'upcoming' : 'past';
}
