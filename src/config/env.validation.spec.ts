import { validateEnv } from './env.validation';

/** Minimum set the schema refuses to boot without. */
function baseEnv(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    JWT_SECRET: 'x'.repeat(32),
    TICKET_QR_SECRET: 'y'.repeat(32),
    ...overrides,
  };
}

describe('validateEnv — payment gateway mode', () => {
  it('boots a development server on the simulated adapter', () => {
    const env = validateEnv(baseEnv({ NODE_ENV: 'development' }));

    expect(env.PAYMENT_GATEWAY_MODE).toBe('simulated');
    expect(env.ALLOW_DEMO_PAYMENTS).toBe('false');
  });

  it('refuses the simulated adapter in production (fail closed)', () => {
    expect(() =>
      validateEnv(
        baseEnv({ NODE_ENV: 'production', PAYMENT_GATEWAY_MODE: 'simulated' }),
      ),
    ).toThrow(/ALLOW_DEMO_PAYMENTS/);
  });

  it('allows a production demo deployment only with the explicit escape hatch', () => {
    const env = validateEnv(
      baseEnv({
        NODE_ENV: 'production',
        PAYMENT_GATEWAY_MODE: 'simulated',
        ALLOW_DEMO_PAYMENTS: 'true',
      }),
    );

    expect(env.PAYMENT_GATEWAY_MODE).toBe('simulated');
  });

  it('requires real credentials for a live gateway', () => {
    expect(() =>
      validateEnv(
        baseEnv({ NODE_ENV: 'production', PAYMENT_GATEWAY_MODE: 'live' }),
      ),
    ).toThrow(/MOMO_PARTNER_CODE|PUBLIC_API_BASE_URL/);
  });

  it('refuses a live mode pointed at the sandbox host', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          NODE_ENV: 'production',
          PAYMENT_GATEWAY_MODE: 'live',
          PUBLIC_API_BASE_URL: 'https://api.example.com',
          MOMO_PARTNER_CODE: 'MOMOPARTNER',
          MOMO_ACCESS_KEY: 'access',
          MOMO_SECRET_KEY: 'secret',
          MOMO_API_BASE_URL: 'https://test-payment.momo.vn',
        }),
      ),
    ).toThrow(/sandbox host/);
  });
});

describe('validateEnv — VNPay gateway', () => {
  it('defaults to the sandbox pay URL with the method switched off', () => {
    const env = validateEnv(baseEnv());

    expect(env.VNPAY_API_BASE_URL).toBe(
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    );
    expect(env.VNPAY_ENABLED).toBe('false');
    expect(env.VNPAY_HTTP_TIMEOUT_MS).toBe(10_000);
  });

  it('accepts explicit VNPay credentials without requiring them', () => {
    const env = validateEnv(
      baseEnv({
        VNPAY_TMN_CODE: 'DEMOV210',
        VNPAY_HASH_SECRET: 'secret',
        VNPAY_ENABLED: 'true',
      }),
    );

    expect(env.VNPAY_TMN_CODE).toBe('DEMOV210');
    expect(env.VNPAY_ENABLED).toBe('true');
  });

  it('refuses a live mode pointed at the VNPay sandbox host', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          NODE_ENV: 'production',
          PAYMENT_GATEWAY_MODE: 'live',
          PUBLIC_API_BASE_URL: 'https://api.example.com',
          MOMO_PARTNER_CODE: 'MOMOPARTNER',
          MOMO_ACCESS_KEY: 'access',
          MOMO_SECRET_KEY: 'secret',
          MOMO_API_BASE_URL: 'https://payment.momo.vn',
          VNPAY_API_BASE_URL:
            'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
        }),
      ),
    ).toThrow(/VNPAY_API_BASE_URL.*sandbox host|sandbox host.*VNPAY/s);
  });
});

describe('validateEnv — admin bootstrap group', () => {
  const ADMIN_GROUP = {
    ADMIN_EMAIL: 'root@prime.dev',
    ADMIN_PASSWORD: 'Admin@123',
    ADMIN_FULLNAME: 'Root Admin',
  };

  it('accepts a fully configured group', () => {
    const env = validateEnv(baseEnv(ADMIN_GROUP));

    expect(env.ADMIN_EMAIL).toBe(ADMIN_GROUP.ADMIN_EMAIL);
  });

  it('accepts the group being completely unset (no-op bootstrap)', () => {
    const env = validateEnv(baseEnv());

    expect(env.ADMIN_EMAIL).toBeUndefined();
  });

  it('refuses a partial group — every missing key is named', () => {
    expect(() =>
      validateEnv(baseEnv({ ADMIN_EMAIL: ADMIN_GROUP.ADMIN_EMAIL })),
    ).toThrow(/ADMIN_PASSWORD.*required|ADMIN_FULLNAME.*required/s);
  });

  it('refuses an ADMIN_PASSWORD that fails the RegisterDto rules', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          ...ADMIN_GROUP,
          ADMIN_PASSWORD: 'weakpass',
        }),
      ),
    ).toThrow(/ADMIN_PASSWORD/);
  });
});
