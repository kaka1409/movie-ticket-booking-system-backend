import { GatewaySignatureError } from '../errors/gateway-signature.error';
import { resolveSimulatedFailReason } from '../utils/simulated-result-code.util';
import { SimulatedGateway } from './simulated.gateway';

// ESM-only module: only the type shape matters here.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const SECRET = 'test-simulated-secret';

function gateway(secret = SECRET): SimulatedGateway {
  return new SimulatedGateway({
    get: (key: string) =>
      key === 'SIMULATED_GATEWAY_SECRET' ? secret : undefined,
  } as never);
}

const createInput = () => ({
  orderId: 'PS-ABC12345',
  requestId: 'REQ-1',
  amount: 180000,
  description: 'PrimeSeat booking',
  expiresAt: new Date('2026-10-22T10:10:00Z'),
  redirectUrl: 'http://localhost:3000/booking/x/status/pending',
  ipnUrl: 'http://localhost:8080/api/v1/payments/ipn/simulated',
});

describe('SimulatedGateway.createPayment', () => {
  it('returns a QR the app renders itself; no redirect, no deep link', async () => {
    const result = await gateway().createPayment(createInput());

    expect(result.kind).toBe('qr');
    if (result.kind !== 'qr') return;
    expect(result.qrPayload).toContain('PS-ABC12345');
    expect(result.qrPayload).toContain('180000');
    expect(result.deeplink).toBeNull();
    expect(result.expiresAt).toEqual(createInput().expiresAt);
  });

  it('signs the QR payload so two orders never share one', async () => {
    const first = await gateway().createPayment(createInput());
    const second = await gateway().createPayment({
      ...createInput(),
      orderId: 'PS-ABC12346',
    });

    if (first.kind !== 'qr' || second.kind !== 'qr') throw new Error('not qr');
    expect(first.qrPayload).not.toBe(second.qrPayload);
  });
});

describe('SimulatedGateway.verifyIpn', () => {
  const base = {
    orderId: 'PS-ABC12345',
    requestId: 'REQ-1',
    amount: 180000,
  } as const;

  it('accepts a payload it signed itself', () => {
    const provider = gateway();
    const ipn = provider.verifyIpn(
      provider.buildIpnPayload({ ...base, outcome: 'success' }),
    );

    expect(ipn).toMatchObject({
      orderId: base.orderId,
      amount: base.amount,
      outcome: 'success',
      failReason: null,
    });
    expect(ipn.providerTransactionId).toBe(`SIM-${base.orderId}`);
  });

  it('maps a decline to the payment_declined reason', () => {
    const provider = gateway();
    const ipn = provider.verifyIpn(
      provider.buildIpnPayload({ ...base, outcome: 'failure' }),
    );

    expect(ipn.outcome).toBe('failure');
    expect(ipn.failReason).toBe('payment_declined');
  });

  it('maps a user cancel to user_cancelled', () => {
    const provider = gateway();
    const ipn = provider.verifyIpn(
      provider.buildIpnPayload({ ...base, outcome: 'cancelled' }),
    );

    expect(ipn.failReason).toBe('user_cancelled');
  });

  it('rejects a tampered amount', () => {
    const provider = gateway();
    const payload = provider.buildIpnPayload({ ...base, outcome: 'success' });

    expect(() => provider.verifyIpn({ ...payload, amount: 1 })).toThrow(
      GatewaySignatureError,
    );
  });

  it('rejects a tampered signature', () => {
    const provider = gateway();
    const payload = provider.buildIpnPayload({ ...base, outcome: 'success' });

    expect(() =>
      provider.verifyIpn({ ...payload, signature: 'f'.repeat(64) }),
    ).toThrow(GatewaySignatureError);
  });

  it('rejects a payload signed with another secret', () => {
    const forged = gateway('another-secret-value').buildIpnPayload({
      ...base,
      outcome: 'success',
    });

    expect(() => gateway().verifyIpn(forged)).toThrow(GatewaySignatureError);
  });

  it('rejects a malformed payload before touching anything', () => {
    expect(() => gateway().verifyIpn({})).toThrow(GatewaySignatureError);
    expect(() => gateway().verifyIpn(null)).toThrow(GatewaySignatureError);
    expect(() => gateway().verifyIpn('not-an-object')).toThrow(
      GatewaySignatureError,
    );
  });
});

describe('resolveSimulatedFailReason', () => {
  it('maps provider codes onto the stored enum', () => {
    expect(resolveSimulatedFailReason(1001)).toBe('insufficient_funds');
    expect(resolveSimulatedFailReason(1006)).toBe('payment_declined');
    expect(resolveSimulatedFailReason(1017)).toBe('user_cancelled');
    expect(resolveSimulatedFailReason(9999)).toBe('gateway_error');
  });
});

describe('SimulatedGateway refunds and status', () => {
  it('refunds immediately with a provider reference', async () => {
    const result = await gateway().refund({
      orderId: 'PS-ABC12345',
      providerTransactionId: 'SIM-PS-ABC12345',
      requestId: 'RF-1',
      amount: 180000,
      description: 'ticket cancelled',
    });

    expect(result).toEqual({
      succeeded: true,
      providerRefundId: 'SIM-RFND-RF-1',
      failureReason: null,
    });
  });

  it('has no out-of-band state to reconcile', async () => {
    await expect(gateway().queryStatus()).resolves.toBeNull();
  });
});
