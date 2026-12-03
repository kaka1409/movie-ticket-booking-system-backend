import { z } from 'zod';

const DURATION_REGEX = /^\d+[dhms]$/;

const invalidDurationMessage = (name: string) =>
  `${name} must be a compact duration like "7d", "12h", "30m" or "45s"`;

/** Credentials a real gateway needs; demo mode requires none of them. */
const REAL_GATEWAY_REQUIRED_KEYS = [
  'PUBLIC_API_BASE_URL',
  'MOMO_PARTNER_CODE',
  'MOMO_ACCESS_KEY',
  'MOMO_SECRET_KEY',
] as const;

/**
 * Environment schema — the app fails fast at boot when a required variable is
 * missing or malformed (instead of crashing mid-request in production).
 */
const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .optional()
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).optional().default(8080),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z
      .string()
      .min(
        32,
        'JWT_SECRET must be at least 32 characters (use a random 64-hex string)',
      ),
    JWT_EXPIRES_IN: z
      .string()
      .regex(DURATION_REGEX, invalidDurationMessage('JWT_EXPIRES_IN'))
      .optional()
      .default('1h'),
    REFRESH_TOKEN_EXPIRES_IN: z
      .string()
      .regex(DURATION_REGEX, invalidDurationMessage('REFRESH_TOKEN_EXPIRES_IN'))
      .optional()
      .default('30d'),
    CORS_ORIGINS: z.string().optional().default('http://localhost:3000'),
    TRUST_PROXY: z.enum(['true', 'false']).optional().default('false'),
    COOKIE_SECURE: z.enum(['true', 'false']).optional().default('true'),
    COOKIE_SAMESITE: z
      .enum(['strict', 'lax', 'none'])
      .optional()
      .default('strict'),
    ENABLE_SWAGGER: z.enum(['true', 'false']).optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).optional().default(10),
    DB_CONNECT_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .default(5000),
    DB_IDLE_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .default(30000),
    REDIS_HOST: z.string().optional().default('localhost'),
    REDIS_PORT: z.coerce
      .number()
      .int()
      .min(1)
      .max(65535)
      .optional()
      .default(6379),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_DB: z.coerce.number().int().min(0).max(15).optional().default(0),
    TICKET_QR_SECRET: z
      .string()
      .min(
        32,
        'TICKET_QR_SECRET must be at least 32 characters (use a random 64-hex string)',
      ),
    PAYMENT_GATEWAY_MODE: z
      .enum(['simulated', 'sandbox', 'live'])
      .optional()
      .default('simulated'),
    /**
     * Escape hatch for a public demo deployment. Without it a production boot
     * in `simulated` mode is refused: that mode serves `POST /payments/:id/simulate`,
     * which would let any signed-in visitor settle their own booking for free.
     */
    ALLOW_DEMO_PAYMENTS: z.enum(['true', 'false']).optional().default('false'),
    /** Public base URL of this API: gateways call it back, so it must be reachable. */
    PUBLIC_API_BASE_URL: z.url().optional(),
    FE_BASE_URL: z.url().optional().default('http://localhost:3000'),
    /** Demo provider secret — not a real credential, it only signs simulated payloads. */
    SIMULATED_GATEWAY_SECRET: z.string().min(16).optional(),
    MOMO_API_BASE_URL: z
      .url()
      .optional()
      .default('https://test-payment.momo.vn'),
    MOMO_PARTNER_CODE: z.string().optional(),
    MOMO_ACCESS_KEY: z.string().optional(),
    MOMO_SECRET_KEY: z.string().optional(),
    /** Sales switch: credentials may exist while the method stays unsellable. */
    MOMO_ENABLED: z.enum(['true', 'false']).optional().default('false'),
    /** Not part of the signature — display metadata MoMo echoes in the app. */
    MOMO_PARTNER_NAME: z.string().optional().default('PrimeSeat'),
    MOMO_STORE_ID: z.string().optional().default('PrimeSeatStore'),
    /** `captureWallet` returns `qrCodeUrl` + `deeplink` + `payUrl` in one call. */
    MOMO_REQUEST_TYPE: z.string().optional().default('captureWallet'),
    MOMO_HTTP_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(60_000)
      .optional()
      .default(10_000),
    /**
     * VNPay is redirect-based: the "API base URL" is the hosted pay page
     * (`vpcpay.html`), not a JSON endpoint. Credentials are optional like
     * MoMo's — the adapter self-gates on their presence.
     */
    VNPAY_API_BASE_URL: z
      .url()
      .optional()
      .default('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
    VNPAY_TMN_CODE: z.string().optional(),
    VNPAY_HASH_SECRET: z.string().optional(),
    /** Sales switch: credentials may exist while the method stays unsellable. */
    VNPAY_ENABLED: z.enum(['true', 'false']).optional().default('false'),
    VNPAY_HTTP_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(60_000)
      .optional()
      .default(10_000),
    TMDB_API_KEY: z.string().optional(),
    TMDB_API_BASE_URL: z
      .url()
      .optional()
      .default('https://api.themoviedb.org/3'),
    TMDB_IMAGE_BASE_URL: z
      .url()
      .optional()
      .default('https://image.tmdb.org/t/p/w500'),
    OPENROUTER_API_KEY: z.string().optional(),
    OPENROUTER_MODEL: z.string().optional().default('openai/gpt-4o-mini'),
    MOVIE_RESEARCH_ENABLED: z
      .enum(['true', 'false'])
      .optional()
      .default('true'),
    /**
     * Demo escape hatch: skip the showtime start/end window at the gate so
     * staff can rehearse QR check-in outside showtime hours. Both bounds are
     * bypassed — never enable on a live deployment.
     */
    CHECKIN_WINDOW_BYPASS: z
      .enum(['true', 'false'])
      .optional()
      .default('false'),
    /**
     * Avatar object storage. `disabled` (the default) keeps a fresh clone
     * booting: the upload route answers 503 MEDIA_NOT_CONFIGURED instead of the
     * app refusing to start without credentials.
     */
    MEDIA_STORAGE: z
      .enum(['disabled', 'cloudinary'])
      .optional()
      .default('disabled'),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    /**
     * Transactional email. `disabled` (the default) logs the rendered mail and
     * still reports success, so a fresh clone boots and dev flows work with no
     * provider account.
     */
    EMAIL_PROVIDER: z
      .enum(['disabled', 'resend'])
      .optional()
      .default('disabled'),
    EMAIL_FROM: z
      .string()
      .optional()
      .default('PrimeSeat <no-reply@primeseat.local>'),
    RESEND_API_KEY: z.string().optional(),
    RESEND_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(60_000)
      .optional()
      .default(10_000),
    /**
     * Inbox that receives contact-form notifications. Optional — empty means
     * "store only": submissions still persist, the mail step is skipped.
     */
    ADMIN_NOTIFY_EMAIL: z
      .string()
      .optional()
      .refine(
        (value) => !value || z.email().safeParse(value).success,
        'ADMIN_NOTIFY_EMAIL must be a valid email address',
      ),
    /**
     * Optional admin bootstrap: all three set → the account is created (or
     * promoted) as ADMIN on every boot; all unset → no-op. env validation
     * enforces the all-or-nothing rule below.
     */
    ADMIN_EMAIL: z
      .string()
      .optional()
      .refine(
        (value) => !value || z.email().safeParse(value).success,
        'ADMIN_EMAIL must be a valid email address',
      ),
    ADMIN_PASSWORD: z.string().optional(),
    ADMIN_FULLNAME: z.string().optional(),
    /**
     * Google Sign-In (GIS credential flow). GOOGLE_CLIENT_ID is the primary
     * OAuth client id — the ID token's `aud` must match it (or one of the
     * comma-separated GOOGLE_CLIENT_IDS, e.g. a staging + prod pair).
     * Unset → POST /auth/google rejects every credential.
     */
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_IDS: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    // A "live" deployment pointed at the sandbox host would look healthy while
    // charging nothing: catch it at boot, not on the first booking.
    if (
      env.PAYMENT_GATEWAY_MODE === 'live' &&
      env.MOMO_API_BASE_URL.includes('test-payment')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['MOMO_API_BASE_URL'],
        message:
          'MOMO_API_BASE_URL is the sandbox host but PAYMENT_GATEWAY_MODE is "live" (use https://payment.momo.vn)',
      });
    }

    if (
      env.PAYMENT_GATEWAY_MODE === 'live' &&
      env.VNPAY_API_BASE_URL.includes('sandbox.vnpayment.vn')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['VNPAY_API_BASE_URL'],
        message:
          'VNPAY_API_BASE_URL is the sandbox host but PAYMENT_GATEWAY_MODE is "live"',
      });
    }

    // A storage adapter chosen without credentials would otherwise fail on the
    // first upload instead of at boot.
    if (env.MEDIA_STORAGE === 'cloudinary') {
      for (const key of [
        'CLOUDINARY_CLOUD_NAME',
        'CLOUDINARY_API_KEY',
        'CLOUDINARY_API_SECRET',
      ] as const) {
        if (env[key]) continue;
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when MEDIA_STORAGE is "cloudinary"`,
        });
      }
    }

    // Same fail-fast rule as MEDIA_STORAGE: a chosen provider without its
    // credential would only surface on the first send.
    if (env.EMAIL_PROVIDER === 'resend' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when EMAIL_PROVIDER is "resend"',
      });
    }

    // Admin bootstrap is all-or-nothing: a partial group would boot an
    // account with a missing credential, which is worse than no bootstrap.
    const adminKeys = [
      'ADMIN_EMAIL',
      'ADMIN_PASSWORD',
      'ADMIN_FULLNAME',
    ] as const;
    const adminSet = adminKeys.filter((key) => env[key]);
    if (adminSet.length > 0 && adminSet.length < adminKeys.length) {
      for (const key of adminKeys) {
        if (env[key]) continue;
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when the ADMIN_* bootstrap group is set`,
        });
      }
    }
    // The seeded password must satisfy the same rules as RegisterDto —
    // a weaker bootstrap credential would be a standing hole.
    if (
      env.ADMIN_PASSWORD &&
      (!env.ADMIN_PASSWORD.match(/^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/) ||
        env.ADMIN_PASSWORD.length < 8)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_PASSWORD'],
        message:
          'ADMIN_PASSWORD must be at least 8 characters with one uppercase letter, one number and one special character',
      });
    }

    if (env.PAYMENT_GATEWAY_MODE === 'simulated') {
      // Fail closed: production must not ship the demo adapter by accident.
      if (env.NODE_ENV === 'production' && env.ALLOW_DEMO_PAYMENTS !== 'true') {
        ctx.addIssue({
          code: 'custom',
          path: ['PAYMENT_GATEWAY_MODE'],
          message:
            'PAYMENT_GATEWAY_MODE is "simulated" in production — the demo adapter would settle payments for free (set ALLOW_DEMO_PAYMENTS=true only for a demo deployment)',
        });
      }
      return;
    }

    for (const key of REAL_GATEWAY_REQUIRED_KEYS) {
      if (env[key]) continue;
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `${key} is required when PAYMENT_GATEWAY_MODE is not "simulated"`,
      });
    }
  });

/**
 * `validate` hook for `ConfigModule.forRoot`.
 *
 * Returns the full original env merged with the validated/normalized values
 * so undeclared variables (e.g. CI-only keys) stay reachable via ConfigService
 * and get assigned back to `process.env`.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues
      .map(
        (issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`,
      )
      .join('\n');
    throw new Error(`Environment validation failed:\n${issues}`);
  }
  return { ...config, ...result.data };
}
