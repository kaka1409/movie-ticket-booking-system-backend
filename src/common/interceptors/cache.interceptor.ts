import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { from, Observable, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { RedisService } from '../../integrations/redis/redis.service';
import { SuccessResponse } from '../response/success.response';
import { CACHE_TTL_KEY, CACHE_KEY_PREFIX } from '../decorators/cache.decorator';

interface CacheEnvelope {
  wrapped: boolean;
  value: unknown;
}

interface CacheableRequest {
  originalUrl?: string;
  url?: string;
  query?: Record<string, unknown>;
}

/**
 * Read-through cache for `@Cache` routes (public, caller-identical — key
 * needs no user). `wrapped` flag defeats double-`{data}` wrap (global
 * Transform outside route interceptor; hit path restores SuccessResponse
 * for byte-identical shape). Failures fall through to PG (unlike
 * holds=503). Never decorate per-caller routes (`GET /seats`).
 */
@Injectable()
export class CacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CacheInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ttl = this.reflector.get<number>(CACHE_TTL_KEY, context.getHandler());
    const keyPrefix = this.reflector.get<string>(
      CACHE_KEY_PREFIX,
      context.getHandler(),
    );

    if (!ttl) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<CacheableRequest>();
    const cacheKey = this.buildCacheKey(keyPrefix, request);

    return from(this.redis.get(cacheKey)).pipe(
      catchError(() => of(null)),
      switchMap((cached) => {
        const payload =
          cached === null ? null : this.parseCacheEnvelope(cached);
        if (payload !== null) {
          this.logger.debug(`Cache hit: ${cacheKey}`);
          return of(this.restoreCachedResponse(payload));
        }

        return next
          .handle()
          .pipe(tap((data) => void this.writeThrough(cacheKey, data, ttl)));
      }),
    );
  }

  private writeThrough(
    cacheKey: string,
    data: unknown,
    ttl: number,
  ): Promise<void> {
    // `instanceof` erases the generic and narrows to `SuccessResponse<any>`,
    // so re-cast to the `unknown` shape — otherwise every field is `any`.
    const wrapped =
      data instanceof SuccessResponse
        ? (data as SuccessResponse<unknown>)
        : null;
    const envelope: CacheEnvelope = wrapped
      ? { wrapped: true, value: { data: wrapped.data, meta: wrapped.meta } }
      : { wrapped: false, value: data };

    return this.redis
      .set(cacheKey, JSON.stringify(envelope), ttl)
      .then(() => {
        this.logger.debug(`Cache set: ${cacheKey}`);
      })
      .catch(() => {
        this.logger.debug(`Cache write skipped: ${cacheKey}`);
      });
  }

  private parseCacheEnvelope(raw: string): CacheEnvelope | null {
    try {
      const parsed = JSON.parse(raw) as CacheEnvelope;
      if (typeof parsed !== 'object' || parsed === null) return null;
      if (typeof parsed.wrapped !== 'boolean') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private restoreCachedResponse(envelope: CacheEnvelope): unknown {
    if (!envelope.wrapped) return envelope.value;

    const { data, meta } = envelope.value as { data: unknown; meta?: unknown };
    return new SuccessResponse(
      data,
      meta as Record<string, unknown> | undefined,
    );
  }

  /**
   * `path` + a query string sorted by key so `?a=1&b=2` and `?b=2&a=1` share
   * one entry (`request.url` would carry the query in its original order and
   * then a second time through `request.query`).
   */
  private buildCacheKey(prefix: string, request: CacheableRequest): string {
    const rawUrl = request.originalUrl ?? request.url ?? '';
    const path = rawUrl.split('?')[0] ?? '';
    const query = Object.entries(request.query ?? {})
      .map(([key, value]) => [key, String(value)] as const)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&');

    return `cache:${prefix}:${path}?${query}`;
  }
}
