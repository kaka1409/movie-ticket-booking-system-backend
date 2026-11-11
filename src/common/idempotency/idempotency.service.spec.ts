import { HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { AppException } from 'src/common/response/error.response';
import { IDEMPOTENCY_TTL_SECONDS } from './constants';
import { IdempotencyService } from './idempotency.service';

// The repository pulls Prisma in at module load; only its shape matters here.
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_HOUR: '0 0 * * * *' },
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));

const NOW = new Date('2026-10-22T09:00:00.000Z');
const KEY = 'checkout-2f8a4c1e';
const HASH = 'hash-a';

function keyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'row-1',
    requestHash: HASH,
    status: 'in_progress',
    responseBody: null,
    ...overrides,
  };
}

function uniqueViolation() {
  return Object.assign(new Error('unique violation'), { code: 'P2002' });
}

interface HarnessOptions {
  /** Results of successive insert attempts: `ok` wins, `conflict` hits the index. */
  creates?: Array<'ok' | 'conflict'>;
  /** Rows returned by successive `getByKey` calls (default: none). */
  lookups?: Array<ReturnType<typeof keyRow> | null>;
  takeoverCount?: number;
  completeError?: Error;
}

function harness(options: HarnessOptions = {}) {
  jest.useFakeTimers().setSystemTime(NOW);

  const creates = [...(options.creates ?? ['ok'])];
  const lookups = [...(options.lookups ?? [])];

  const repository = {
    create: jest.fn<Promise<{ id: string }>, [Record<string, unknown>]>(() => {
      const outcome = creates.shift() ?? 'ok';
      return outcome === 'conflict'
        ? Promise.reject(uniqueViolation())
        : Promise.resolve({ id: 'row-1' });
    }),
    getByKey: jest.fn<
      Promise<ReturnType<typeof keyRow> | null>,
      [string, string, string]
    >(() => Promise.resolve(lookups.length > 0 ? lookups.shift()! : null)),
    takeOver: jest.fn<Promise<{ count: number }>, [string, Date, string, Date]>(
      () => Promise.resolve({ count: options.takeoverCount ?? 0 }),
    ),
    complete: jest.fn<Promise<{ count: number }>, [string, unknown, Date]>(
      () =>
        options.completeError
          ? Promise.reject(options.completeError)
          : Promise.resolve({ count: 1 }),
    ),
    deleteById: jest.fn<Promise<{ count: number }>, [string]>(() =>
      Promise.resolve({ count: 1 }),
    ),
    purgeExpired: jest.fn<Promise<{ count: number }>, [Date]>(() =>
      Promise.resolve({ count: 0 }),
    ),
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new IdempotencyService(
    repository as never,
    redisLock as never,
  );
  const logger = (service as unknown as { logger: Record<string, () => void> })
    .logger;
  jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(logger, 'error').mockImplementation(() => undefined);

  return { service, repository };
}

function begin(
  service: IdempotencyService,
  overrides: Record<string, unknown> = {},
) {
  return service.begin({
    userId: 'u-1',
    route: 'bookings.create',
    key: KEY,
    requestHash: HASH,
    ...overrides,
  });
}

async function captureError(promise: Promise<unknown>): Promise<AppException> {
  try {
    await promise;
  } catch (error) {
    return error as AppException;
  }
  throw new Error('expected the call to throw');
}

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('IdempotencyService.begin', () => {
  it('claims the key before the handler runs, with a 24 h TTL', async () => {
    const h = harness();

    const claim = await begin(h.service);

    expect(claim).toEqual({ kind: 'fresh', id: 'row-1' });
    const [payload] = h.repository.create.mock.calls[0];
    expect(payload).toMatchObject({
      userId: 'u-1',
      route: 'bookings.create',
      key: KEY,
      requestHash: HASH,
      status: 'in_progress',
      expiresAt: new Date(NOW.getTime() + IDEMPOTENCY_TTL_SECONDS * 1000),
    });
  });

  it('replays the stored envelope of a finished request', async () => {
    const stored = { data: { id: 'b-1' }, meta: { replayed: true } };
    const h = harness({
      creates: ['conflict'],
      lookups: [keyRow({ status: 'completed', responseBody: stored })],
    });

    const claim = await begin(h.service);

    expect(claim).toEqual({ kind: 'replay', response: stored });
    expect(h.repository.takeOver).not.toHaveBeenCalled();
  });

  it('rejects the same key carrying another body', async () => {
    const h = harness({
      creates: ['conflict'],
      lookups: [keyRow({ requestHash: 'hash-b' })],
    });

    const error = await captureError(begin(h.service));

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IDEMPOTENCY_KEY_REUSED);
    expect(error.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('answers 409 while the original request still runs', async () => {
    const h = harness({ creates: ['conflict'], lookups: [keyRow()] });

    const error = await captureError(begin(h.service));

    expect(error.code).toBe(ERROR_CODES.IDEMPOTENCY_IN_PROGRESS);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    // The lock is fresh: nobody may steal it.
    const [id, staleBefore] = h.repository.takeOver.mock.calls[0];
    expect(id).toBe('row-1');
    expect(staleBefore.getTime()).toBe(NOW.getTime() - 30_000);
  });

  it('takes over a lock whose owner vanished', async () => {
    const h = harness({
      creates: ['conflict'],
      lookups: [keyRow()],
      takeoverCount: 1,
    });

    const claim = await begin(h.service);

    expect(claim).toEqual({ kind: 'fresh', id: 'row-1' });
  });

  it('inserts again when the winner was purged mid-flight', async () => {
    const h = harness({ creates: ['conflict', 'ok'], lookups: [null] });

    const claim = await begin(h.service);

    expect(claim.kind).toBe('fresh');
    expect(h.repository.create).toHaveBeenCalledTimes(2);
  });

  it('validates the key format before touching the database', async () => {
    const h = harness();

    const error = await captureError(begin(h.service, { key: 'short' }));

    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(h.repository.create).not.toHaveBeenCalled();
  });

  it('lets a non-unique database error through', async () => {
    const h = harness();
    const boom = new Error('connection reset');
    h.repository.create.mockImplementationOnce(() => Promise.reject(boom));

    await expect(begin(h.service)).rejects.toBe(boom);
  });
});

describe('IdempotencyService.complete', () => {
  it('stores the response without converting dates or decimals', async () => {
    const h = harness();

    await h.service.complete('row-1', {
      data: { startTime: new Date('2026-10-22T12:00:00.000Z'), amount: '100' },
    });

    const [id, body] = h.repository.complete.mock.calls[0];
    expect(id).toBe('row-1');
    expect(body).toEqual({
      data: { startTime: '2026-10-22T12:00:00.000Z', amount: '100' },
    });
  });

  it('frees the key and keeps the response when bookkeeping fails', async () => {
    const h = harness({ completeError: new Error('write failed') });

    await expect(h.service.complete('row-1', { data: {} })).resolves.toBe(
      undefined,
    );

    expect(h.repository.deleteById).toHaveBeenCalledWith('row-1');
  });
});

describe('IdempotencyService.release', () => {
  it('drops the lock so the client may retry', async () => {
    const h = harness();

    await h.service.release('row-1');

    expect(h.repository.deleteById).toHaveBeenCalledWith('row-1');
  });

  it('swallows a failing delete', async () => {
    const h = harness();
    h.repository.deleteById.mockImplementationOnce(() =>
      Promise.reject(new Error('db down')),
    );

    await expect(h.service.release('row-1')).resolves.toBe(undefined);
  });
});
