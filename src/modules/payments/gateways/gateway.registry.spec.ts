import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import { PaymentGatewayRegistry } from './gateway.registry';
import { MoMoGateway } from './momo.gateway';
import { SimulatedGateway } from './simulated.gateway';
import { VnpayGateway } from './vnpay.gateway';

// ESM-only module: only the type shape matters here.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const simulated = new SimulatedGateway({ get: () => undefined } as never);

const MOMO_ENV: Record<string, string> = {
  MOMO_API_BASE_URL: 'https://test-payment.momo.vn',
  MOMO_PARTNER_CODE: 'MOMOTEST',
  MOMO_ACCESS_KEY: 'AK-TEST-123',
  MOMO_SECRET_KEY: 'SK-TEST-456',
};

const VNPAY_ENV: Record<string, string> = {
  VNPAY_API_BASE_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  VNPAY_TMN_CODE: 'DEMOV210',
  VNPAY_HASH_SECRET: 'HASH-TEST-123',
};

function momoGateway(configured = true): MoMoGateway {
  return new MoMoGateway({
    get: (key: string) => (configured ? MOMO_ENV[key] : undefined),
  } as never);
}

function vnpayGateway(configured = true): VnpayGateway {
  return new VnpayGateway({
    get: (key: string) => (configured ? VNPAY_ENV[key] : undefined),
  } as never);
}

interface RegistryOptions {
  /** `MOMO_ENABLED` — may a *new* charge be opened? */
  momoEnabled?: boolean;
  /** Credentials present. */
  momoConfigured?: boolean;
  /** `VNPAY_ENABLED` — may a *new* charge be opened? */
  vnpayEnabled?: boolean;
  /** Credentials present. */
  vnpayConfigured?: boolean;
}

function registry(
  mode?: string,
  {
    momoEnabled = false,
    momoConfigured = true,
    vnpayEnabled = false,
    vnpayConfigured = true,
  }: RegistryOptions = {},
): PaymentGatewayRegistry {
  const env: Record<string, string> = {
    MOMO_ENABLED: momoEnabled ? 'true' : 'false',
    VNPAY_ENABLED: vnpayEnabled ? 'true' : 'false',
  };
  if (mode !== undefined) env.PAYMENT_GATEWAY_MODE = mode;

  return new PaymentGatewayRegistry(
    { get: (key: string) => env[key] } as never,
    simulated,
    momoGateway(momoConfigured),
    vnpayGateway(vnpayConfigured),
  );
}

describe('PaymentGatewayRegistry', () => {
  it('defaults to demo mode, where only the simulated method is sellable', () => {
    const subject = registry();

    expect(subject.isSimulated).toBe(true);
    expect(subject.getGateway('simulated')).toBe(simulated);
    expect(subject.isEnabled('simulated')).toBe(true);
    expect(subject.forMethod('simulated')).toBe(simulated);
  });

  it('never dresses a real method in the demo adapter', () => {
    // A charge that never reached MoMo must not be recorded as one.
    const subject = registry('simulated', { momoEnabled: true });

    expect(subject.getGateway('momo')).toBeNull();
    expect(subject.getGateway('vnpay')).toBeNull();
    expect(subject.isEnabled('momo')).toBe(false);
    expect(subject.isEnabled('vnpay')).toBe(false);
    expect(() => subject.forMethod('momo')).toThrow(GatewayNotConfiguredError);
    expect(() => subject.forMethod('vnpay')).toThrow(GatewayNotConfiguredError);
  });

  it('keeps the real adapter reachable while the method is switched off', () => {
    // Switched off only stops *new sales*: an in-flight charge must still be
    // settleable by its webhook, otherwise the money would answer 404.
    const subject = registry('sandbox', { momoEnabled: false });

    expect(subject.isSimulated).toBe(false);
    expect(subject.getGateway('momo')).toBeInstanceOf(MoMoGateway);
    expect(subject.getProvider('momo')).toBeInstanceOf(MoMoGateway);
    expect(subject.isEnabled('momo')).toBe(false);
    expect(subject.getGateway('vnpay')).toBeInstanceOf(VnpayGateway);
    expect(subject.getProvider('vnpay')).toBeInstanceOf(VnpayGateway);
    expect(subject.isEnabled('vnpay')).toBe(false);
    expect(() => subject.forMethod('momo')).toThrow(GatewayNotConfiguredError);
    expect(() => subject.forMethod('vnpay')).toThrow(GatewayNotConfiguredError);
  });

  it('opens new charges once the switch and the credentials are both there', () => {
    const subject = registry('sandbox', { momoEnabled: true });

    expect(subject.isEnabled('momo')).toBe(true);
    expect(subject.forMethod('momo')).toBeInstanceOf(MoMoGateway);
  });

  it('stays unavailable when the switch is on but credentials are missing', () => {
    const subject = registry('sandbox', {
      momoEnabled: true,
      momoConfigured: false,
    });

    expect(subject.getGateway('momo')).toBeNull();
    expect(subject.isEnabled('momo')).toBe(false);
    expect(() => subject.forMethod('momo')).toThrow(GatewayNotConfiguredError);
    expect(() => subject.forProvider('momo')).toThrow(
      GatewayNotConfiguredError,
    );
  });

  it('opens VNPay charges once its switch and credentials are both there', () => {
    const subject = registry('sandbox', { vnpayEnabled: true });

    expect(subject.isEnabled('vnpay')).toBe(true);
    expect(subject.forMethod('vnpay')).toBeInstanceOf(VnpayGateway);
  });

  it('keeps VNPay unreachable when credentials are missing', () => {
    const subject = registry('sandbox', {
      vnpayEnabled: true,
      vnpayConfigured: false,
    });

    expect(subject.getGateway('vnpay')).toBeNull();
    expect(subject.isEnabled('vnpay')).toBe(false);
    expect(() => subject.forMethod('vnpay')).toThrow(GatewayNotConfiguredError);
    expect(() => subject.forProvider('vnpay')).toThrow(
      GatewayNotConfiguredError,
    );
  });

  it('is never sellable outside demo mode', () => {
    for (const mode of ['sandbox', 'live']) {
      const subject = registry(mode, { momoEnabled: true });

      expect(subject.getGateway('simulated')).toBeNull();
      expect(subject.isEnabled('simulated')).toBe(false);
      expect(() => subject.forMethod('simulated')).toThrow(
        GatewayNotConfiguredError,
      );
    }
  });

  it('resolves a webhook by provider id, not by the picked method', () => {
    const subject = registry('simulated');

    expect(subject.forProvider('simulated')).toBe(simulated);
    expect(subject.getProvider('simulated')).toBe(simulated);
  });

  it('refuses a webhook from a provider this mode does not run', () => {
    const subject = registry('simulated');

    expect(subject.getProvider('momo')).toBeNull();
    expect(() => subject.forProvider('momo')).toThrow(
      GatewayNotConfiguredError,
    );
    expect(() =>
      registry('sandbox', { vnpayConfigured: false }).forProvider('vnpay'),
    ).toThrow(GatewayNotConfiguredError);
    expect(registry('sandbox').forProvider('vnpay')).toBeInstanceOf(
      VnpayGateway,
    );
  });
});
