import { toPaymentIntent } from './payment-intent.mapper';

const base = {
  id: 'p-1',
  bookingId: 'b-1',
  transferId: null,
  method: 'momo' as const,
  amount: '125000.00',
  status: 'pending' as const,
  reason: null,
  transactionRef: 'PS-ABCD1234',
  qrPayload: null,
  deeplink: null,
  payUrl: null,
  expiresAt: new Date('2026-10-22T10:00:00.000Z'),
};

describe('toPaymentIntent', () => {
  it('maps a QR intent and converts the decimal amount', () => {
    const intent = toPaymentIntent({
      ...base,
      qrPayload: 'SIMULATED|PS-ABCD1234|125000|abc',
      deeplink: 'momo://app?orderId=PS-ABCD1234',
    });

    expect(intent).toMatchObject({
      paymentId: 'p-1',
      bookingId: 'b-1',
      transferId: null,
      method: 'momo',
      status: 'pending',
      amount: 125000,
      transactionRef: 'PS-ABCD1234',
      kind: 'qr',
      expiresAt: '2026-10-22T10:00:00.000Z',
    });
  });

  it('names the transfer a transfer charge settles', () => {
    const intent = toPaymentIntent({
      ...base,
      bookingId: 'b-9',
      transferId: 'tr-1',
    });

    expect(intent.bookingId).toBe('b-9');
    expect(intent.transferId).toBe('tr-1');
  });

  it('keeps a redirect handle distinct from a QR one', () => {
    const intent = toPaymentIntent({
      ...base,
      payUrl: 'https://gateway.test/pay/PS-ABCD1234',
      deeplink: null,
    });

    expect(intent.kind).toBe('redirect');
    expect(intent.qrPayload).toBeNull();
    expect(intent.payUrl).toBe('https://gateway.test/pay/PS-ABCD1234');
  });

  it('advertises no kind when the attempt never got a provider handle', () => {
    const intent = toPaymentIntent({
      ...base,
      status: 'success',
      expiresAt: null,
    });

    expect(intent.kind).toBeNull();
    expect(intent.expiresAt).toBeNull();
  });
});
