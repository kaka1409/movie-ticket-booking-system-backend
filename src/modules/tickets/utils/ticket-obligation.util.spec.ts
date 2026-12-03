import { showtimeEndingInMinutes } from 'src/common/utils/showtime-fixture';
import {
  classifyTicketBucket,
  ticketMoneyState,
  visibleTicketRefunds,
  type TicketObligationRow,
} from './ticket-obligation.util';

const NOW = new Date();

function payment({
  id,
  kind = 'booking',
  status = 'success',
  transferId = null,
  refunds = [],
}: {
  id: string;
  kind?: string;
  status?: string;
  transferId?: string | null;
  refunds?: { id: string; amount: number; status: string; createdAt: Date }[];
}) {
  return { id, kind, status, transferId, refunds };
}

function refund({
  id,
  amount = 150000,
  status = 'pending',
  createdAt = new Date('2026-10-11T12:00:00Z'),
}: {
  id: string;
  amount?: number;
  status?: string;
  createdAt?: Date;
}) {
  return { id, amount, status, createdAt };
}

function transfer({
  id,
  status,
  senderId = 'u-1',
  recipientId = 'u-2',
  amount = 150000,
  settledPaymentId = null,
}: {
  id: string;
  status: string;
  senderId?: string;
  recipientId?: string;
  amount?: number;
  settledPaymentId?: string | null;
}) {
  return { id, status, senderId, recipientId, amount, settledPaymentId };
}

function ticket({
  id = 't-1',
  ownerId = 'u-1',
  status = 'active',
  bookingStatus = 'paid',
  userId = 'u-1',
  settledPaymentId = null,
  endInMinutes = 120,
  payments = [],
  transfers = [],
}: {
  id?: string;
  ownerId?: string;
  status?: string;
  bookingStatus?: string;
  userId?: string;
  settledPaymentId?: string | null;
  endInMinutes?: number;
  payments?: ReturnType<typeof payment>[];
  transfers?: ReturnType<typeof transfer>[];
}): TicketObligationRow {
  return {
    id,
    ownerId,
    status,
    booking: {
      id: `b-${id}`,
      userId,
      status: bookingStatus,
      settledPaymentId,
      payments,
      showtime: showtimeEndingInMinutes(endInMinutes),
    },
    transfers,
  };
}

describe('visibleTicketRefunds', () => {
  it('surfaces refunds on the booking settlement payment for the payer', () => {
    const row = ticket({
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-1', status: 'succeeded' })],
        }),
      ],
    });

    const refunds = visibleTicketRefunds(row, 'u-1');
    expect(refunds).toHaveLength(1);
    expect(refunds[0].status).toBe('succeeded');
    expect(refunds[0].amount).toBe(150000);
    expect(refunds[0].createdAt).toBeInstanceOf(Date);
    // A bystander who paid nothing sees nothing.
    expect(visibleTicketRefunds(row, 'u-9')).toEqual([]);
  });

  it('ignores refunds on non-settlement successful charges when the settler is known', () => {
    // settler = pay-1; pay-2 is a late duplicate that already carries its own
    // duplicate_payment refund — real, but NOT this ticket's settlement refund.
    const row = ticket({
      settledPaymentId: 'pay-1',
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-settler' })],
        }),
        payment({
          id: 'pay-2',
          refunds: [refund({ id: 'r-dup', status: 'succeeded' })],
        }),
      ],
    });

    const refunds = visibleTicketRefunds(row, 'u-1');
    expect(refunds).toHaveLength(1);
    expect(refunds[0].status).toBe('pending');
  });

  it('falls back to every successful charge when identity is ambiguous (read visibility)', () => {
    const row = ticket({
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-1', status: 'failed' })],
        }),
        payment({
          id: 'pay-2',
          refunds: [refund({ id: 'r-2', status: 'succeeded' })],
        }),
      ],
    });

    // Two successes, no settler: creation would fail closed, but for display
    // every real refund row is an obligation the operator must see.
    expect(visibleTicketRefunds(row, 'u-1').map((r) => r.status)).toEqual([
      'failed',
      'succeeded',
    ]);
  });

  it('resolves a received ticket to the transfer charge, not the booking charge', () => {
    const row = ticket({
      ownerId: 'u-2',
      userId: 'u-1',
      settledPaymentId: null,
      payments: [
        payment({
          id: 'pay-booking',
          refunds: [refund({ id: 'r-booking', status: 'succeeded' })],
        }),
        payment({
          id: 'pay-transfer',
          kind: 'transfer',
          transferId: 'tr-1',
          refunds: [refund({ id: 'r-transfer', status: 'processing' })],
        }),
      ],
      transfers: [
        transfer({
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          settledPaymentId: 'pay-transfer',
        }),
      ],
    });

    // u-2 paid the transfer charge: only ITS refunds are theirs.
    expect(visibleTicketRefunds(row, 'u-2').map((r) => r.status)).toEqual([
      'processing',
    ]);
    // u-1 is the booking payer and the sender: the booking refund is theirs.
    expect(visibleTicketRefunds(row, 'u-1').map((r) => r.status)).toEqual([
      'succeeded',
    ]);
  });
});

describe('ticketMoneyState', () => {
  it('surfaces the unresolved refund over a newer succeeded one', () => {
    const row = ticket({
      payments: [
        payment({
          id: 'pay-1',
          refunds: [
            refund({ id: 'r-new', status: 'succeeded' }),
            refund({ id: 'r-old', status: 'pending' }),
          ],
        }),
      ],
    });

    const money = ticketMoneyState(row, 'u-1');
    expect(money.refundStatus).toBe('pending');
    expect(money.obligation).toEqual({
      kind: 'refund',
      direction: 'received',
      amount: 150000,
      refundStatus: 'pending',
    });
  });

  it('keeps a failed refund open — it is not resolved', () => {
    const row = ticket({
      status: 'refunded',
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-1', status: 'failed' })],
        }),
      ],
    });

    expect(ticketMoneyState(row, 'u-1').obligation?.refundStatus).toBe(
      'failed',
    );
  });

  it('emits a transfer_payment obligation while the recipient has not paid', () => {
    const row = ticket({
      transfers: [
        transfer({ id: 'tr-1', status: 'awaiting_payment', amount: 150000 }),
      ],
    });

    expect(ticketMoneyState(row, 'u-1').obligation).toEqual({
      kind: 'transfer_payment',
      direction: 'received',
      amount: 150000,
    });
    // The recipient does not own the ticket yet — nothing is theirs to see.
    expect(ticketMoneyState(row, 'u-2').obligation).toBeNull();
  });

  it('emits a transfer_offer obligation while the recipient has not answered', () => {
    const row = ticket({
      transfers: [transfer({ id: 'tr-1', status: 'pending', amount: 150000 })],
    });

    expect(ticketMoneyState(row, 'u-1').obligation).toEqual({
      kind: 'transfer_offer',
      direction: 'sent',
      amount: 150000,
    });
    // The offer is the sender's to watch — the recipient owns nothing yet.
    expect(ticketMoneyState(row, 'u-2').obligation).toBeNull();
  });
});

describe('classifyTicketBucket', () => {
  it('files a plain usable ticket under upcoming', () => {
    expect(classifyTicketBucket(ticket({}), 'u-1', NOW)).toBe('upcoming');
  });

  it('files a used ticket under past', () => {
    expect(classifyTicketBucket(ticket({ status: 'used' }), 'u-1', NOW)).toBe(
      'past',
    );
  });

  it('keeps an ended showtime under past', () => {
    expect(
      classifyTicketBucket(ticket({ endInMinutes: -30 }), 'u-1', NOW),
    ).toBe('past');
  });

  it('moves a ticket with a pending offer to processing for the sender', () => {
    // The offer revokes the QR, so the ticket is not usable — and the sender
    // is still waiting on the recipient, so it is not history either.
    const row = ticket({
      transfers: [transfer({ id: 'tr-1', status: 'pending' })],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('processing');
    // The recipient does not own the ticket — the offer never reaches their
    // lists at all.
    expect(classifyTicketBucket(row, 'u-2', NOW)).toBe('past');
  });

  it('returns a declined-offer ticket to upcoming for the sender', () => {
    const row = ticket({
      transfers: [transfer({ id: 'tr-1', status: 'declined' })],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('upcoming');
  });

  it('moves a ticket with an awaiting_payment deal to processing', () => {
    const row = ticket({
      transfers: [transfer({ id: 'tr-1', status: 'awaiting_payment' })],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('processing');
  });

  it('keeps a cancelled ticket with a pending refund in processing, not past', () => {
    const row = ticket({
      status: 'refunded',
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-1', status: 'processing' })],
        }),
      ],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('processing');
  });

  it('lets the same ticket reach past once the refund succeeded', () => {
    const row = ticket({
      status: 'refunded',
      payments: [
        payment({
          id: 'pay-1',
          refunds: [refund({ id: 'r-1', status: 'succeeded' })],
        }),
      ],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('past');
  });

  it('keeps a transferred-away ticket in processing while the booking refund is open', () => {
    const row = ticket({
      ownerId: 'u-2',
      userId: 'u-1',
      transfers: [
        transfer({ id: 'tr-1', status: 'accepted', settledPaymentId: 'tp-1' }),
      ],
      payments: [
        payment({
          id: 'pay-booking',
          refunds: [refund({ id: 'r-1', status: 'pending' })],
        }),
        payment({
          id: 'tp-1',
          kind: 'transfer',
          transferId: 'tr-1',
          status: 'success',
        }),
      ],
    });

    // u-1 sent it and is the booking payer: the settlement refund is theirs.
    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('processing');
    // u-2 owns it and paid the transfer charge — which has no refunds.
    expect(classifyTicketBucket(row, 'u-2', NOW)).toBe('upcoming');
  });

  it('does not leak the new owner’s open transfer into the sender’s bucket', () => {
    // After the hand-over the recipient opened their own awaiting_payment
    // deal — the original sender must not see it as THEIR obligation.
    const row = ticket({
      ownerId: 'u-2',
      userId: 'u-1',
      transfers: [
        transfer({ id: 'tr-1', status: 'accepted' }),
        transfer({
          id: 'tr-2',
          status: 'awaiting_payment',
          senderId: 'u-2',
          recipientId: 'u-3',
        }),
      ],
    });

    expect(classifyTicketBucket(row, 'u-1', NOW)).toBe('past');
    expect(classifyTicketBucket(row, 'u-2', NOW)).toBe('processing');
  });
});
