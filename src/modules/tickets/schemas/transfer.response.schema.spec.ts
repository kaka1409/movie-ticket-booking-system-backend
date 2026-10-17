import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from './transfer.response.schema';

describe('TransferDetailResponseSchema', () => {
  it('copies seat ids and formats createdAt', () => {
    const seats = ['seat-1', 'seat-2'];
    const parsed = TransferDetailResponseSchema.parse({
      id: 'tr-1',
      ticketId: 't-1',
      senderId: 'u-1',
      recipientId: 'u-2',
      seats: seats.map((seatId) => ({ seatId })),
      transferSnacks: true,
      status: 'pending',
      createdAt: new Date('2026-10-12T10:00:00.000Z'),
    });

    expect(parsed).toEqual({
      id: 'tr-1',
      status: 'pending',
      recipientId: 'u-2',
      seatIds: ['seat-1', 'seat-2'],
      transferSnacks: true,
      createdAt: '2026-10-12T10:00:00.000Z',
    });
    expect(parsed.seatIds).not.toBe(seats);
  });
});

describe('TransferDecisionResponseSchema', () => {
  it('passes id/status through', () => {
    expect(
      TransferDecisionResponseSchema.parse({ id: 'tr-1', status: 'accepted' }),
    ).toEqual({ id: 'tr-1', status: 'accepted' });
  });
});
