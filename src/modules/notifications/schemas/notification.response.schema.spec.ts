import { notificationResponseSchema } from './notification.response.schema';

describe('notificationResponseSchema', () => {
  const row = {
    id: 'n-1',
    userId: 'u-1',
    type: 'success',
    title: 'Payment successful',
    message: 'Your booking is confirmed.',
    href: '/tickets/t-1',
    actionLabel: 'View ticket',
    isRead: false,
    meta: { ticketId: 't-1' },
    createdAt: new Date('2026-10-17T08:00:00.000Z'),
    updatedAt: new Date('2026-10-17T08:00:00.000Z'),
  };

  it('maps a row to the wire shape with an ISO timestamp', () => {
    expect(notificationResponseSchema.parse(row)).toEqual({
      id: 'n-1',
      type: 'success',
      title: 'Payment successful',
      message: 'Your booking is confirmed.',
      href: '/tickets/t-1',
      actionLabel: 'View ticket',
      isRead: false,
      meta: { ticketId: 't-1' },
      createdAt: '2026-10-17T08:00:00.000Z',
    });
  });

  it('strips extra Prisma columns and nulls an absent meta', () => {
    const result = notificationResponseSchema.parse({
      ...row,
      isRead: true,
      meta: null,
    });

    expect(result).not.toHaveProperty('userId');
    expect(result).not.toHaveProperty('updatedAt');
    expect(result.meta).toBeNull();
    expect(result.isRead).toBe(true);
  });
});
