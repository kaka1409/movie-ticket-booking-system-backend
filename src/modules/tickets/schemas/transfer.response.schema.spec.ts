import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from './transfer.response.schema';

describe('TransferDetailResponseSchema', () => {
  it('formats the frozen amount and createdAt', () => {
    const parsed = TransferDetailResponseSchema.parse({
      id: 'tr-1',
      ticketId: 't-1',
      senderId: 'u-1',
      recipientId: 'u-2',
      // Prisma.Decimal arrives as an opaque object.
      amount: { valueOf: () => 150000 },
      status: 'pending',
      paymentExpiresAt: null,
      createdAt: new Date('2026-10-12T10:00:00.000Z'),
    });

    expect(parsed).toEqual({
      id: 'tr-1',
      status: 'pending',
      recipientId: 'u-2',
      amount: 150000,
      createdAt: '2026-10-12T10:00:00.000Z',
    });
  });
});

describe('TransferDecisionResponseSchema', () => {
  it('passes id/status through', () => {
    expect(
      TransferDecisionResponseSchema.parse({
        id: 'tr-1',
        status: 'awaiting_payment',
      }),
    ).toEqual({ id: 'tr-1', status: 'awaiting_payment' });
  });
});
