import { ServiceUnavailableException } from '@nestjs/common';
import type { HealthCheckService } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import type { PrismaService } from 'src/database/prisma/prisma.service';
import type { RedisService } from 'src/integrations/redis/redis.service';

// @nestjs/terminus is ESM-only under jest — provide minimal stand-ins that
// keep the controller's real wiring (attempt → withTimeout → aggregate).
jest.mock('@nestjs/terminus', () => {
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

  return {
    HealthCheckService: class HealthCheckService {},
    HealthIndicatorService,
    PrismaHealthIndicator,
    HealthCheck: () => () => undefined,
  };
});

// PrismaService/RedisService pull in the pg pool + ioredis; the controller only
// hands them to the indicators, so fakes are enough.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/integrations/redis/redis.service', () => ({
  RedisService: class RedisService {},
}));

import {
  HealthIndicatorService,
  PrismaHealthIndicator,
} from '@nestjs/terminus';

/**
 * Minimal stand-in for Terminus' HealthCheckService: run every indicator
 * thunk, merge the per-key results, and answer 503 (`ServiceUnavailableException`)
 * when any indicator reports `down` — the same contract the real executor gives
 * the `@HealthCheck()` route.
 */
function fakeHealthCheckService() {
  return {
    check: jest.fn(
      async (
        indicators: (() => Promise<Record<string, { status: string }>>)[],
      ) => {
        const details: Record<string, { status: string }> = {};
        let down = false;
        for (const indicator of indicators) {
          const result = await indicator();
          for (const [key, value] of Object.entries(result)) {
            details[key] = value;
            if (value.status === 'down') down = true;
          }
        }
        const info = Object.fromEntries(
          Object.entries(details).filter(([, v]) => v.status === 'up'),
        );
        const error = Object.fromEntries(
          Object.entries(details).filter(([, v]) => v.status !== 'up'),
        );
        if (down) {
          throw new ServiceUnavailableException({
            status: 'error',
            info,
            error,
            details,
          });
        }
        return { status: 'ok', info, error: {}, details };
      },
    ),
  } as unknown as HealthCheckService;
}

function harness(options: { redisPing?: () => Promise<string> }) {
  const healthIndicatorService = new HealthIndicatorService();
  const prismaHealth = new PrismaHealthIndicator(healthIndicatorService);
  const healthCheckService = fakeHealthCheckService();

  const prisma = {
    $runCommandRaw: jest.fn().mockResolvedValue({}),
  };
  const redis = {
    ping: jest.fn(options.redisPing ?? (() => Promise.resolve('PONG'))),
    describeConnection: jest.fn(() => 'redis://fake:6379'),
  };

  const controller = new HealthController(
    healthCheckService,
    healthIndicatorService,
    prismaHealth,
    prisma as unknown as PrismaService,
    redis as unknown as RedisService,
  );

  return { controller, prisma, redis, healthCheckService };
}

describe('HealthController.live', () => {
  it('answers ok without touching any dependency', () => {
    const { controller, prisma, redis } = harness({});

    expect(controller.live()).toEqual({ status: 'ok' });
    expect(prisma.$runCommandRaw).not.toHaveBeenCalled();
    expect(redis.ping).not.toHaveBeenCalled();
  });
});

describe('HealthController.ready / checkDatabaseAndRedis', () => {
  it('checks database (Prisma ping) and redis, all up → 200 shape', async () => {
    const { controller, prisma, redis } = harness({});

    const result = (await controller.ready()) as {
      status: string;
      details: Record<string, { status: string }>;
    };

    expect(result.status).toBe('ok');
    expect(result.details.database.status).toBe('up');
    expect(result.details.redis.status).toBe('up');
    expect(prisma.$runCommandRaw).toHaveBeenCalledWith({ ping: 1 });
    expect(redis.ping).toHaveBeenCalled();
    expect(redis.describeConnection).toHaveBeenCalled();
  });

  it('the /health alias runs the same checks', async () => {
    const { controller } = harness({});

    const result = (await controller.checkDatabaseAndRedis()) as {
      status: string;
    };

    expect(result.status).toBe('ok');
  });

  it('a failing Redis ping surfaces as 503 via ServiceUnavailableException', async () => {
    const { controller } = harness({
      redisPing: () => Promise.reject(new Error('ECONNREFUSED')),
    });

    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('a failing Prisma ping surfaces as 503', async () => {
    const { controller, prisma } = harness({});
    prisma.$runCommandRaw.mockRejectedValue(new Error('connection lost'));

    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
