import 'reflect-metadata';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of, throwError, type Observable } from 'rxjs';
import { Idempotent } from '../decorators/idempotent.decorator';
import { hashRequest } from '../idempotency/utils/request-hash.util';
import { IdempotencyInterceptor } from './idempotency.interceptor';

jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_HOUR: '0 0 * * * *' },
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

class CheckoutController {
  @Idempotent('bookings.create')
  create(): string {
    return 'created';
  }

  read(): string {
    return 'read';
  }
}

/** The raw function object — `proto.method` would trip `unbound-method`. */
const handlerOf = (name: string): (() => unknown) =>
  Object.getOwnPropertyDescriptor(CheckoutController.prototype, name)
    ?.value as () => unknown;

const CREATE = handlerOf('create');
const READ = handlerOf('read');

const KEY = 'checkout-2f8a4c1e';
const BODY = { seatIds: ['s-1'], paymentMethod: 'momo' };

interface RequestShape {
  headers: Record<string, string | undefined>;
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: unknown;
  user?: { id: string };
}

function harness(options: { request?: Partial<RequestShape> } = {}) {
  const idempotency = {
    begin: jest.fn(),
    complete: jest.fn(() => Promise.resolve()),
    release: jest.fn(() => Promise.resolve()),
  };
  const response = { setHeader: jest.fn() };
  const request: RequestShape = {
    headers: { 'idempotency-key': KEY },
    params: {},
    query: {},
    body: BODY,
    user: { id: 'u-1' },
    ...options.request,
  };

  const interceptor = new IdempotencyInterceptor(
    idempotency as never,
    new Reflector(),
  );
  const context = (handler: () => unknown): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => CheckoutController,
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    }) as unknown as ExecutionContext;

  return { interceptor, idempotency, response, context };
}

function next(value: unknown) {
  const handle = jest.fn((): Observable<unknown> => of(value));
  return { next: { handle } as CallHandler, handle };
}

describe('IdempotencyInterceptor', () => {
  it('leaves routes without @Idempotent untouched', async () => {
    const h = harness();
    const call = next('read');

    const result = await h.interceptor.intercept(h.context(READ), call.next);

    expect(await firstValueFrom(result)).toBe('read');
    expect(h.idempotency.begin).not.toHaveBeenCalled();
  });

  it('leaves requests without the header on the plain path', async () => {
    const h = harness({ request: { headers: {} } });
    const call = next('created');

    const result = await h.interceptor.intercept(h.context(CREATE), call.next);

    expect(await firstValueFrom(result)).toBe('created');
    expect(h.idempotency.begin).not.toHaveBeenCalled();
    expect(h.idempotency.complete).not.toHaveBeenCalled();
  });

  it('claims the key, then stores the finished envelope', async () => {
    const h = harness();
    h.idempotency.begin.mockResolvedValue({ kind: 'fresh', id: 'row-1' });
    const call = next({ data: 'created' });

    const result = await h.interceptor.intercept(h.context(CREATE), call.next);

    expect(await firstValueFrom(result)).toEqual({ data: 'created' });
    expect(h.idempotency.begin).toHaveBeenCalledWith({
      userId: 'u-1',
      route: 'bookings.create',
      key: KEY,
      requestHash: hashRequest({ params: {}, query: {}, body: BODY }),
    });
    expect(h.idempotency.complete).toHaveBeenCalledWith('row-1', {
      data: 'created',
    });
  });

  it('replays a stored envelope without running the handler again', async () => {
    const h = harness();
    const stored = { data: 'created' };
    h.idempotency.begin.mockResolvedValue({ kind: 'replay', response: stored });
    const call = next({ data: 'second run' });

    const result = await h.interceptor.intercept(h.context(CREATE), call.next);

    expect(await firstValueFrom(result)).toBe(stored);
    expect(call.handle).not.toHaveBeenCalled();
    expect(h.idempotency.complete).not.toHaveBeenCalled();
    expect(h.response.setHeader).toHaveBeenCalledWith(
      'Idempotency-Replayed',
      'true',
    );
  });

  it('frees the key when the handler fails', async () => {
    const h = harness();
    h.idempotency.begin.mockResolvedValue({ kind: 'fresh', id: 'row-1' });
    const boom = new Error('seat taken');
    const call = {
      handle: jest.fn((): Observable<unknown> => throwError(() => boom)),
    } as unknown as CallHandler;

    await expect(h.interceptor.intercept(h.context(CREATE), call)).rejects.toBe(
      boom,
    );

    expect(h.idempotency.release).toHaveBeenCalledWith('row-1');
    expect(h.idempotency.complete).not.toHaveBeenCalled();
  });
});
