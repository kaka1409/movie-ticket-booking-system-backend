import 'reflect-metadata';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, type Observable, of } from 'rxjs';
import { CacheInterceptor } from './cache.interceptor';
import { TransformInterceptor } from './transform.interceptor';
import { Cache } from '../decorators/cache.decorator';
import { SuccessResponse } from '../response/success.response';
import type { RedisService } from '../../integrations/redis/redis.service';

// The real module pulls in `@nestjs/config`, which ships ESM-only and cannot
// be required from this CommonJS test — only the type is needed here.
jest.mock('../../integrations/redis/redis.service', () => ({
  RedisService: class RedisService {},
}));

class CatalogController {
  @Cache(300)
  list(): string {
    return 'list';
  }

  bare(): string {
    return 'bare';
  }
}

/** The raw function object — `proto.method` would trip `unbound-method`. */
const handlerOf = (name: string): (() => unknown) =>
  Object.getOwnPropertyDescriptor(CatalogController.prototype, name)
    ?.value as () => unknown;

const LIST = handlerOf('list');
const BARE = handlerOf('bare');

const redisGet = jest.fn((): Promise<string | null> => Promise.resolve(null));
const redisSet = jest.fn((): Promise<void> => Promise.resolve());
const redis = { get: redisGet, set: redisSet } as unknown as RedisService;

const createNext = (value: unknown) => {
  const handle = jest.fn((): Observable<unknown> => of(value));
  const next: CallHandler = { handle };
  return { next, handle };
};

const createContext = (
  handler: () => unknown,
  request: Record<string, unknown>,
): ExecutionContext =>
  ({
    getHandler: () => handler,
    // Reflector reads metadata off the class too; a bare undefined is not a
    // valid metadata target.
    getClass: () => class SpecController {},
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const run = (
  interceptor: CacheInterceptor,
  context: ExecutionContext,
  next: CallHandler,
): Promise<unknown> => firstValueFrom(interceptor.intercept(context, next));

describe('CacheInterceptor', () => {
  let interceptor: CacheInterceptor;

  beforeEach(() => {
    jest.clearAllMocks();
    interceptor = new CacheInterceptor(new Reflector(), redis);
  });

  it('leaves handlers without @Cache untouched', async () => {
    const payload = new SuccessResponse('bare');
    const { next, handle } = createNext(payload);

    const out = await run(
      interceptor,
      createContext(BARE, { originalUrl: '/bare' }),
      next,
    );

    expect(handle).toHaveBeenCalledTimes(1);
    expect(redisGet).not.toHaveBeenCalled();
    expect(out).toBe(payload);
  });

  it('on a miss runs the handler and stores the wrapped envelope', async () => {
    const payload = new SuccessResponse({ items: [1, 2, 3] }, { page: 1 });
    const { next, handle } = createNext(payload);

    const out = await run(
      interceptor,
      createContext(LIST, {
        originalUrl: '/movies?b=2&a=1',
        query: { b: '2', a: '1' },
      }),
      next,
    );

    expect(handle).toHaveBeenCalledTimes(1);
    expect(out).toBe(payload);
    // the key takes the path from the URL but the query from `request.query`,
    // sorted — so ?a=1&b=2 and ?b=2&a=1 share one entry
    expect(redisGet).toHaveBeenCalledWith(
      'cache:CatalogController:list:/movies?a=1&b=2',
    );
    expect(redisSet).toHaveBeenCalledWith(
      'cache:CatalogController:list:/movies?a=1&b=2',
      JSON.stringify({
        wrapped: true,
        value: { data: { items: [1, 2, 3] }, meta: { page: 1 } },
      }),
      300,
    );
  });

  it('on a hit restores a SuccessResponse without running the handler', async () => {
    redisGet.mockResolvedValue(
      JSON.stringify({
        wrapped: true,
        value: { data: { items: [1, 2, 3] }, meta: { page: 1 } },
      }),
    );
    const { next, handle } = createNext(new SuccessResponse({ items: [] }));

    const out = await run(
      interceptor,
      createContext(LIST, { originalUrl: '/movies' }),
      next,
    );

    expect(handle).not.toHaveBeenCalled();
    expect(out).toBeInstanceOf(SuccessResponse);
    expect(out).toEqual(new SuccessResponse({ items: [1, 2, 3] }, { page: 1 }));

    // The global interceptor sits outside this one — a plain object here
    // would come back as { data: { data, meta } }.
    const transformed = await firstValueFrom(
      new TransformInterceptor<unknown>(new Reflector()).intercept(
        createContext(LIST, { originalUrl: '/movies' }),
        createNext(out).next,
      ),
    );
    expect(transformed).toEqual({
      data: { items: [1, 2, 3] },
      meta: { page: 1 },
    });
    expect(transformed).not.toHaveProperty('data.data');
  });

  it('falls back to the handler when the Redis read fails', async () => {
    redisGet.mockRejectedValue(new Error('redis down'));
    const { next, handle } = createNext(new SuccessResponse('live'));

    const out = await run(
      interceptor,
      createContext(LIST, { originalUrl: '/movies' }),
      next,
    );

    expect(handle).toHaveBeenCalledTimes(1);
    expect(out).toEqual(new SuccessResponse('live'));
  });

  it('falls back to the handler when the cached entry is corrupt', async () => {
    redisGet.mockResolvedValue('{ not json');
    const { next, handle } = createNext(new SuccessResponse('live'));

    const out = await run(
      interceptor,
      createContext(LIST, { originalUrl: '/movies' }),
      next,
    );

    expect(handle).toHaveBeenCalledTimes(1);
    expect(out).toEqual(new SuccessResponse('live'));
  });

  it('never lets a failed cache write break the response', async () => {
    redisSet.mockRejectedValue(new Error('redis down'));
    const payload = new SuccessResponse('live');
    const { next, handle } = createNext(payload);

    const out = await run(
      interceptor,
      createContext(LIST, { originalUrl: '/movies' }),
      next,
    );

    expect(handle).toHaveBeenCalledTimes(1);
    expect(out).toBe(payload);
  });
});
