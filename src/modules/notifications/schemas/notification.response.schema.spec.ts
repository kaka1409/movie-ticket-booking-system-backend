import { makeNotificationResponseSchema } from './notification.response.schema';

describe('makeNotificationResponseSchema', () => {
  const row = {
    id: 'n-1',
    userId: 'u-1',
    type: 'success',
    code: null,
    params: null,
    title: 'Payment successful',
    message: 'Your booking is confirmed.',
    href: '/tickets/t-1',
    actionLabel: 'View ticket',
    isRead: false,
    meta: { ticketId: 't-1' },
    createdAt: new Date('2026-10-17T08:00:00.000Z'),
    updatedAt: new Date('2026-10-17T08:00:00.000Z'),
  };

  const codedRow = {
    ...row,
    code: 'payment_success',
    params: { ticketId: 't-1', movieTitle: 'Dune: Part Two' },
  };

  it('maps a row to the wire shape with an ISO timestamp', () => {
    expect(makeNotificationResponseSchema('en').parse(row)).toEqual({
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

  it('re-renders the stored code + params in the requested locale', () => {
    const result = makeNotificationResponseSchema('vn').parse(codedRow);

    expect(result.title).toBe('Thanh toán thành công');
    expect(result.message).toContain('Dune: Part Two');
    expect(result.message).toContain('đã được xác nhận');
    expect(result.actionLabel).toBe('Xem vé');
    expect(result.href).toBe('/tickets/t-1');
  });

  it('falls back to the stored text when the row carries no usable code', () => {
    expect(
      makeNotificationResponseSchema('vn').parse({
        ...row,
        code: 'legacy_code',
      }),
    ).toMatchObject({
      title: 'Payment successful',
      message: 'Your booking is confirmed.',
      actionLabel: 'View ticket',
    });
  });

  it('strips extra Prisma columns and nulls an absent meta', () => {
    const result = makeNotificationResponseSchema('en').parse({
      ...row,
      isRead: true,
      meta: null,
    });

    expect(result).not.toHaveProperty('userId');
    expect(result).not.toHaveProperty('updatedAt');
    expect(result).not.toHaveProperty('code');
    expect(result).not.toHaveProperty('params');
    expect(result.meta).toBeNull();
    expect(result.isRead).toBe(true);
  });
});
