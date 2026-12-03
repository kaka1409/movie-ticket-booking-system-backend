import {
  formatRefundOccurredAt,
  parseRefundStatusPayload,
  toRefundStatusPayload,
  type RefundStatusSource,
} from './refund-status.util';
import type { RefundStatusPayload } from '../types/refund-status-payload.type';

const source: RefundStatusSource = {
  id: 'rf-1',
  paymentId: 'pay-1',
  amount: { valueOf: () => 125000 },
  reason: 'user_cancelled',
  payment: {
    bookingId: 'b-1',
    transactionRef: 'PS-ABCD1234',
    booking: { userId: 'u-1', ticket: { id: 't-1' } },
  },
};

describe('toRefundStatusPayload', () => {
  it('snapshots the terminal outcome self-contained', () => {
    const payload = toRefundStatusPayload(
      source,
      {
        status: 'succeeded',
        providerRefundId: 'SIM-RFND-rf-1',
        failureReason: null,
        completedAt: new Date('2026-10-23T03:30:00.000Z'),
      },
      new Date('2026-10-23T03:31:00.000Z'),
    );

    expect(payload).toEqual({
      refundId: 'rf-1',
      paymentId: 'pay-1',
      bookingId: 'b-1',
      ticketId: 't-1',
      amount: 125000,
      outcome: 'succeeded',
      reason: 'user_cancelled',
      failureReason: null,
      providerRefundId: 'SIM-RFND-rf-1',
      transactionRef: 'PS-ABCD1234',
      occurredAt: '2026-10-23T03:30:00.000Z',
    });
  });

  it('falls back to the resolve time and a null ticket', () => {
    const payload = toRefundStatusPayload(
      {
        ...source,
        payment: {
          ...source.payment,
          booking: { userId: 'u-1', ticket: null },
        },
      },
      { status: 'failed', failureReason: 'provider refused' },
      new Date('2026-10-23T04:00:00.000Z'),
    );

    expect(payload.ticketId).toBeNull();
    expect(payload.outcome).toBe('failed');
    expect(payload.failureReason).toBe('provider refused');
    expect(payload.occurredAt).toBe('2026-10-23T04:00:00.000Z');
  });
});

describe('parseRefundStatusPayload', () => {
  const valid: RefundStatusPayload = {
    refundId: 'rf-1',
    paymentId: 'pay-1',
    bookingId: 'b-1',
    ticketId: null,
    amount: 125000,
    outcome: 'failed',
    reason: null,
    failureReason: 'boom',
    providerRefundId: null,
    transactionRef: null,
    occurredAt: '2026-10-23T03:30:00.000Z',
  };

  it('accepts a complete payload', () => {
    expect(parseRefundStatusPayload(valid)).toEqual(valid);
  });

  it('rejects non-objects and missing fields', () => {
    expect(parseRefundStatusPayload(null)).toBeNull();
    expect(parseRefundStatusPayload('x')).toBeNull();
    expect(parseRefundStatusPayload({ ...valid, amount: '125000' })).toBeNull();
    expect(
      parseRefundStatusPayload({ ...valid, outcome: 'pending' }),
    ).toBeNull();
    expect(
      parseRefundStatusPayload({ ...valid, occurredAt: 'not-a-date' }),
    ).toBeNull();
    expect(parseRefundStatusPayload({ ...valid, ticketId: 42 })).toBeNull();
  });
});

describe('formatRefundOccurredAt', () => {
  it('renders the instant in cinema wall clock (UTC+7)', () => {
    // 03:30 UTC = 10:30 in Asia/Ho_Chi_Minh.
    expect(formatRefundOccurredAt('2026-10-23T03:30:00.000Z')).toContain(
      '10:30',
    );
    expect(formatRefundOccurredAt('2026-10-23T03:30:00.000Z')).toContain(
      '23/10/2026',
    );
  });
});
