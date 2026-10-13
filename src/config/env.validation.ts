import { z } from 'zod';

/** Compact duration strings: "7d", "12h", "30m", "45s" */
const DURATION_REGEX = /^\d+[dhms]$/;

const invalidDurationMessage = (name: string) =>
  `${name} must be a compact duration like "7d", "12h", "30m" or "45s"`;

/**
 * Environment schema — the app fails fast at boot when a required variable is
 * missing or malformed (instead of crashing mid-request in production).
 */
const envSchema = z.object({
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
    .default('7d'),
  REFRESH_TOKEN_EXPIRES_IN: z
    .string()
    .regex(DURATION_REGEX, invalidDurationMessage('REFRESH_TOKEN_EXPIRES_IN'))
    .optional()
    .default('30d'),
  CORS_ORIGINS: z.string().optional().default('http://localhost:3000'),
  TRUST_PROXY: z.enum(['true', 'false']).optional().default('false'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional().default('true'),
  /** unset → enabled unless NODE_ENV=production; "true"/"false" forces it */
  ENABLE_SWAGGER: z.enum(['true', 'false']).optional(),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).optional().default(10),
  DB_CONNECT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(0)
    .optional()
    .default(5000),
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(0).optional().default(30000),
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
  /**
   * Source of randomness for ticket QR tokens. Deliberately separate from
   * `JWT_SECRET`: rotating the session secret must not invalidate the QR codes
   * already printed on tickets people are carrying.
   */
  TICKET_QR_SECRET: z
    .string()
    .min(
      32,
      'TICKET_QR_SECRET must be at least 32 characters (use a random 64-hex string)',
    ),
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
