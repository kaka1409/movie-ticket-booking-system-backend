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
