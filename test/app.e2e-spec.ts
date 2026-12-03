import 'reflect-metadata';

// Env fallbacks so ConfigModule-independent boot never depends on .env.local.
// The mocked ConfigService below reads straight from process.env.
process.env.DATABASE_URL ??= 'postgres://e2e:e2e@localhost:5432/e2e';
process.env.JWT_SECRET ??= 'e2e-jwt-secret-'.padEnd(64, '0');
process.env.TICKET_QR_SECRET ??= 'e2e-qr-secret-'.padEnd(64, '0');
process.env.NODE_ENV ??= 'test';

// The generated Prisma client + pg adapter are not needed under jest — every
// repository receives the fake below via overrideProvider. Mocking the module
// also keeps PrismaService a plain class token (same convention as unit specs).
jest.mock('../src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

// `jose` is ESM-only; Google sign-in is not under test here.
jest.mock('../src/modules/auth/utils/google-id-token.util', () => ({
  verifyGoogleIdToken: jest.fn(() =>
    Promise.reject(new Error('Google sign-in disabled in e2e')),
  ),
}));

// ─── ESM-only package stand-ins ────────────────────────────────────────────
// Several @nestjs/* packages ship ESM-only builds that jest's CJS runtime
// cannot require. Each mock below keeps the surface the app actually uses;
// nothing here reaches the network or a database.

jest.mock('@nestjs/config', () => {
  const { Global, Module } =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

  class ConfigService {
    get(key: string, defaultValue?: unknown) {
      const value = process.env[key];
      return value === undefined ? defaultValue : value;
    }
    getOrThrow(key: string) {
      const value = process.env[key];
      if (value === undefined) throw new Error(`Missing env ${key}`);
      return value;
    }
  }

  const configService = new ConfigService();

  @Global()
  @Module({
    providers: [{ provide: ConfigService, useValue: configService }],
    exports: [ConfigService],
  })
  class ConfigModule {
    static forRoot() {
      return { module: ConfigModule };
    }
    static forFeature() {
      return { module: ConfigModule };
    }
  }

  return { ConfigModule, ConfigService };
});

jest.mock('@nestjs/jwt', () => {
  const { Global, Module } =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

  class JwtService {
    sign() {
      return 'e2e-access-token';
    }
    verify() {
      return {};
    }
    verifyAsync() {
      return Promise.resolve({});
    }
    decode() {
      return null;
    }
  }

  @Global()
  @Module({
    providers: [{ provide: JwtService, useValue: new JwtService() }],
    exports: [JwtService],
  })
  class JwtModule {
    static register() {
      return { module: JwtModule };
    }
    static registerAsync() {
      return { module: JwtModule };
    }
  }

  return { JwtModule, JwtService };
});

jest.mock('@nestjs/passport', () => {
  const crypto = jest.requireActual<typeof import('crypto')>('crypto');
  const passport = jest.requireActual<{ use: (strategy: unknown) => void }>(
    'passport',
  );
  const { Module, UnauthorizedException } =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

  /** Minimal HS256 check — enough for guard wiring tests, no JWKS/network. */
  function verifyHs256(token: string, secret: string) {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('malformed token');
    const [header, payload, signature] = parts;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (expected !== signature) throw new Error('bad signature');
    const claims = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { exp?: number; sub?: string; role?: string };
    if (claims.exp !== undefined && claims.exp * 1000 <= Date.now()) {
      throw new Error('token expired');
    }
    return claims;
  }

  function AuthGuard() {
    return class PassportAuthGuardMixin {
      canActivate(context: {
        switchToHttp: () => {
          getRequest: () => {
            headers: Record<string, unknown>;
            user?: Record<string, unknown>;
          };
        };
      }) {
        const request = context.switchToHttp().getRequest();
        const authorization = request.headers.authorization;
        if (
          typeof authorization === 'string' &&
          authorization.startsWith('Bearer ')
        ) {
          try {
            const claims = verifyHs256(
              authorization.slice('Bearer '.length),
              process.env.JWT_SECRET ?? '',
            );
            request.user = {
              id: claims.sub,
              role: claims.role,
              fullname: 'E2E User',
              email: 'e2e@example.com',
            };
            return true;
          } catch {
            throw new UnauthorizedException('Invalid or expired token');
          }
        }
        throw new UnauthorizedException('Authentication required');
      }
    };
  }

  // Mirrors @nestjs/passport's real mixin: appends a verify callback that
  // delegates to the strategy's `validate`, then registers with passport.
  function PassportStrategy(mixin: new (...args: never[]) => object) {
    return class extends mixin {
      constructor(...args: never[]) {
        const callback = async (...params: unknown[]) => {
          const done = params[params.length - 1] as (
            err: unknown,
            user: unknown,
          ) => void;
          try {
            const validate = (
              this as unknown as {
                validate: (...p: unknown[]) => Promise<unknown>;
              }
            ).validate;
            done(null, await validate.apply(this, params));
          } catch (err) {
            done(err, null);
          }
        };
        super(...([...args, callback] as never[]));
        passport.use(this);
      }
    };
  }

  @Module({})
  class PassportModule {
    static register() {
      return { module: PassportModule };
    }
  }

  return { AuthGuard, PassportStrategy, PassportModule };
});

jest.mock('@nestjs/schedule', () => {
  const { Module } =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

  @Module({})
  class ScheduleModule {
    static forRoot() {
      return { module: ScheduleModule };
    }
  }

  return {
    ScheduleModule,
    Cron: () => () => undefined,
    CronExpression: {
      EVERY_MINUTE: '* * * * *',
      EVERY_HOUR: '0 * * * *',
      EVERY_DAY_AT_2AM: '0 2 * * *',
    },
  };
});

jest.mock('@nestjs/terminus', () => {
  const { Injectable, Module, ServiceUnavailableException } =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

  @Injectable()
  class HealthIndicatorService {
    check(key: string) {
      return {
        attempt(fn: (options: { signal: AbortSignal }) => Promise<unknown>) {
          return {
            withTimeout: (ms?: number) => {
              void ms;
              return Promise.resolve()
                .then(() => fn({ signal: new AbortController().signal }))
                .then((data) => ({
                  [key]: { status: 'up', ...(data as object) },
                }))
                .catch((error: unknown) => ({
                  [key]: {
                    status: 'down',
                    message: error instanceof Error ? error.message : 'error',
                  },
                }));
            },
          };
        },
      };
    }
  }

  @Injectable()
  class PrismaHealthIndicator {
    constructor(private readonly indicators: HealthIndicatorService) {}
    pingCheck(
      key: string,
      prisma: { $runCommandRaw: (cmd: { ping: number }) => Promise<unknown> },
    ) {
      return this.indicators
        .check(key)
        .attempt(() => prisma.$runCommandRaw({ ping: 1 }))
        .withTimeout(1000);
    }
  }

  @Injectable()
  class HealthCheckService {
    async check(indicators: (() => Promise<Record<string, unknown>>)[]) {
      const details: Record<string, unknown> = {};
      const info: Record<string, unknown> = {};
      const error: Record<string, unknown> = {};
      let down = false;
      for (const indicator of indicators) {
        const result = (await indicator()) as Record<
          string,
          { status: string }
        >;
        for (const [key, value] of Object.entries(result)) {
          details[key] = value;
          if (value.status === 'up') info[key] = value;
          else {
            error[key] = value;
            down = true;
          }
        }
      }
      if (down) {
        throw new ServiceUnavailableException({
          status: 'error',
          info,
          error,
          details,
        });
      }
      return { status: 'ok', info, error: {}, details };
    }
  }

  @Module({
    providers: [
      HealthCheckService,
      HealthIndicatorService,
      PrismaHealthIndicator,
    ],
    exports: [
      HealthCheckService,
      HealthIndicatorService,
      PrismaHealthIndicator,
    ],
  })
  class TerminusModule {}

  return {
    TerminusModule,
    HealthCheckService,
    HealthIndicatorService,
    PrismaHealthIndicator,
    HealthCheck: () => () => undefined,
  };
});

// ─── Infrastructure fakes ──────────────────────────────────────────────────

/**
 * PrismaService stand-in: explicit jest.fn surfaces for the routes under test
 * plus a Proxy fallback so cron sweeps / untouched modules get safe defaults
 * ([] for findMany, 0 for count, null for findUnique, {count:0} for writes).
 */
interface FakePrisma {
  contactMessage: { create: jest.Mock };
  user: { findUnique: jest.Mock };
  refreshToken: { findUnique: jest.Mock };
  [key: string]: unknown;
}

function createFakePrisma(): FakePrisma {
  type ModelStub = Record<string, (...args: never[]) => Promise<unknown>>;
  const fallback = (model: string): ModelStub =>
    new Proxy(
      {},
      {
        get: (_target, method) => {
          if (typeof method !== 'string') return undefined;
          return () => {
            if (method === 'findMany' || method === 'groupBy') {
              return Promise.resolve([]);
            }
            if (method === 'count') return Promise.resolve(0);
            if (method === 'aggregate') return Promise.resolve({});
            if (method.startsWith('find')) return Promise.resolve(null);
            if (method === 'create' || method === 'upsert') {
              return Promise.resolve({ id: `${model}-fake` });
            }
            if (method.startsWith('update') || method.startsWith('delete')) {
              return Promise.resolve({ count: 0 });
            }
            return Promise.resolve(null);
          };
        },
      },
    );

  const prisma: Record<string, unknown> = {
    $connect: jest.fn(() => Promise.resolve()),
    $disconnect: jest.fn(() => Promise.resolve()),
    $queryRaw: jest.fn(() => Promise.resolve([{ ok: 1 }])),
    $executeRaw: jest.fn(() => Promise.resolve(0)),
    $runCommandRaw: jest.fn(() => Promise.resolve({})),
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.resolve([]),
    ),
    user: {
      findUnique: jest.fn(() => Promise.resolve(null)),
      findFirst: jest.fn(() => Promise.resolve(null)),
      count: jest.fn(() => Promise.resolve(0)),
      create: jest.fn(() => Promise.resolve({ id: 'user-fake' })),
    },
    contactMessage: {
      create: jest.fn((args: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: 'cm-e2e',
          name: args.data.name ?? null,
          email: args.data.email,
          subject: args.data.subject,
          message: args.data.message,
          status: 'NEW',
          userId: null,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ),
    },
    refreshToken: {
      findUnique: jest.fn(() => Promise.resolve(null)),
    },
  };

  return new Proxy(prisma, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (typeof prop === 'string' && !prop.startsWith('$')) {
        return fallback(prop);
      }
      return undefined;
    },
  }) as unknown as FakePrisma;
}

function createFakeRedis() {
  // Raw client used by RedisLockService.withLock (SET NX + EVAL release).
  const rawClient = new Proxy(
    {},
    {
      get: (_t, method) => {
        if (method === 'set') return () => Promise.resolve('OK');
        if (method === 'eval') return () => Promise.resolve(1);
        if (method === 'get') return () => Promise.resolve(null);
        if (method === 'scan') return () => Promise.resolve(['0', []]);
        return () => Promise.resolve(null);
      },
    },
  );

  return {
    ping: jest.fn(() => Promise.resolve('PONG')),
    describeConnection: jest.fn(() => 'redis://e2e-fake'),
    getRawRedisClient: jest.fn(() => rawClient),
    get: jest.fn(() => Promise.resolve(null)),
    set: jest.fn(() => Promise.resolve('OK')),
    scanKeys: jest.fn(() => Promise.resolve([])),
    deleteMultiple: jest.fn(() => Promise.resolve(0)),
    quit: jest.fn(() => Promise.resolve('OK')),
  };
}

// ─── Suite ─────────────────────────────────────────────────────────────────

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ValidationError } from 'class-validator';
import cookieParser from 'cookie-parser';
import type { Server } from 'http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma/prisma.service';
import { RedisService } from '../src/integrations/redis/redis.service';
import { MailService } from '../src/integrations/mail/mail.service';
import { IdempotencyService } from '../src/common/idempotency/idempotency.service';
import { IdempotencyInterceptor } from '../src/common/interceptors/idempotency.interceptor';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaExceptionFilter } from '../src/common/filters/prisma-exception.filter';
import { UnknownExceptionFilter } from '../src/common/filters/unknown-exception.filter';
import { AppException } from '../src/common/response/error.response';
import { ERROR_CODES } from '../src/common/constants/error-codes';

describe('App (e2e) — offline, mocked infrastructure', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: ReturnType<typeof createFakePrisma>;

  beforeAll(async () => {
    prisma = createFakePrisma();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(RedisService)
      .useValue(createFakeRedis())
      .overrideProvider(MailService)
      .useValue({
        sendEmail: jest.fn(() => Promise.resolve({ success: true as const })),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());

    // Mirror main.ts: same interceptors, filters and ValidationPipe so the
    // wire behaviour under test is the production one.
    app.useGlobalInterceptors(
      new IdempotencyInterceptor(
        app.get(IdempotencyService),
        app.get(Reflector),
      ),
      new TransformInterceptor(app.get(Reflector)),
    );
    app.useGlobalFilters(
      new UnknownExceptionFilter(),
      new PrismaExceptionFilter(),
      new HttpExceptionFilter(),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors: ValidationError[]) => {
          const details: { code: string; message: string; field: string }[] =
            [];
          const collect = (items: ValidationError[], parent = '') => {
            for (const item of items) {
              const field = parent
                ? `${parent}.${item.property}`
                : item.property;
              for (const message of Object.values(item.constraints ?? {})) {
                details.push({
                  code: ERROR_CODES.VALIDATION_ERROR,
                  message,
                  field,
                });
              }
              collect(item.children ?? [], field);
            }
          };
          collect(errors);
          return new AppException({
            code: ERROR_CODES.VALIDATION_ERROR,
            message: 'Validation failed',
            status: 400,
            details,
          });
        },
      }),
    );

    await app.init();
    server = app.getHttpServer() as Server;
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  describe('health probes', () => {
    it('GET /api/v1/health/live → 200 without dependencies', async () => {
      const res = await request(server).get('/api/v1/health/live').expect(200);

      expect(res.body as unknown).toEqual({ data: { status: 'ok' } });
    });

    it('GET /api/v1/health/ready → 200 with fake PG + Redis', async () => {
      const res = await request(server).get('/api/v1/health/ready').expect(200);

      const body = res.body as {
        data: {
          status: string;
          details: Record<string, { status: string }>;
        };
      };
      expect(body.data.status).toBe('ok');
      expect(body.data.details.database.status).toBe('up');
      expect(body.data.details.redis.status).toBe('up');
    });

    it('GET /api/v1/health → same readiness alias', async () => {
      await request(server).get('/api/v1/health').expect(200);
    });
  });

  describe('public contact form', () => {
    const validBody = {
      name: 'E2E Visitor',
      email: 'visitor@example.com',
      subject: 'Cannot find my booking',
      message: 'I booked seats but got no confirmation email.',
    };

    it('POST /api/v1/contact → 201 and persists via the repository', async () => {
      const res = await request(server)
        .post('/api/v1/contact')
        .send(validBody)
        .expect(201);

      const body = res.body as { data: { message: string } };
      expect(body.data.message).toContain('received');
      expect(prisma.contactMessage.create).toHaveBeenCalledWith({
        data: {
          name: 'E2E Visitor',
          email: 'visitor@example.com',
          subject: 'Cannot find my booking',
          message: 'I booked seats but got no confirmation email.',
        },
      });
    });

    it('POST /api/v1/contact with an unknown field → 400 (whitelist)', async () => {
      await request(server)
        .post('/api/v1/contact')
        .send({ ...validBody, hacker: 'yes' })
        .expect(400);
    });

    it('POST /api/v1/contact with an invalid email → 400', async () => {
      await request(server)
        .post('/api/v1/contact')
        .send({ ...validBody, email: 'not-an-email' })
        .expect(400);
    });
  });

  describe('auth guard wiring', () => {
    it('POST /api/v1/auth/login with unknown email → 401 INVALID_CREDENTIALS', async () => {
      const res = await request(server)
        .post('/api/v1/auth/login')
        .send({ email: 'ghost@example.com', password: 'whatever-123' })
        .expect(401);

      const body = res.body as { error: { code: string } };
      expect(body.error.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    });

    it('POST /api/v1/auth/login with a missing password → 400', async () => {
      await request(server)
        .post('/api/v1/auth/login')
        .send({ email: 'ghost@example.com' })
        .expect(400);
    });

    it('GET /api/v1/user without a token → 401 (global JWT guard)', async () => {
      const res = await request(server).get('/api/v1/user').expect(401);

      const body = res.body as { error: { code: string } };
      expect(body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('GET /api/v1/user with a garbage Bearer token → 401', async () => {
      await request(server)
        .get('/api/v1/user')
        .set('Authorization', 'Bearer not-a-jwt')
        .expect(401);
    });

    it('GET /api/v1/wishlist without credentials → 401 (ReadAuthGuard)', async () => {
      await request(server).get('/api/v1/wishlist').expect(401);
    });
  });

  describe('throttling', () => {
    it('POST /api/v1/auth/login is rate limited (route @Throttle limit 10/min)', async () => {
      // The route declares @Throttle({ limit: 10 }) per IP per minute. Earlier
      // tests in this file already spent 2 hits on the same bucket, so the
      // 429 must arrive within the next 10 requests — every preceding
      // response is a normal 401/400, never an early throttle.
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        const res = await request(server)
          .post('/api/v1/auth/login')
          .send({ email: 'ghost@example.com', password: 'x'.repeat(8) });
        statuses.push(res.status);
        if (res.status === 429) break;
      }
      expect(statuses.at(-1)).toBe(429);
      expect(statuses.slice(0, -1).every((s) => s === 401 || s === 400)).toBe(
        true,
      );
    });
  });
});
