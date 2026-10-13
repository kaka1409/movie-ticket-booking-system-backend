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

/** What gets written to Redis — remembers whether the handler wrapped it. */
interface CacheEnvelope {
  wrapped: boolean;
  value: unknown;
}

/** The part of an Express request the cache key is derived from. */
interface CacheableRequest {
  originalUrl?: string;
  url?: string;
  query?: Record<string, unknown>;
}

/**
 * Best-effort read-through cache for `@Cache(ttl, prefix)`-decorated route
 * handlers (movies / showtimes / combo / food — all public and identical for
 * every caller, so the key needs no user segment).
 *
 * **Why the `wrapped` flag.** `TransformInterceptor` is registered globally,
 * and Nest puts global interceptors *outside* route ones, so on a cache hit
 * the value returned here still passes through `TransformInterceptor`. That
 * interceptor unwraps `SuccessResponse` instances but wraps anything else —
 * so a plain `JSON.parse`d envelope would come back as
 * `{ data: { data, meta } }`. Restoring a real `SuccessResponse` makes the hit
 * path and the live path produce byte-identical shapes.
 *
 * Cache failures are never fatal: an unreachable Redis or an unreadable entry
 * falls through to the handler and the query hits PostgreSQL. This is
 * deliberately different from the seat-hold path, where Redis is a hard
 * dependency that answers 503.
 *
 * NEVER decorate a per-caller endpoint (e.g. `GET /seats`, which embeds the
 * caller's own holds) — the key carries no identity.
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
      // Redis read failed → behave as if nothing was cached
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
        // The response already went out — a failed write must not surface.
        this.logger.debug(`Cache write skipped: ${cacheKey}`);
      });
  }

  /** Corrupt/foreign entry → `null` so the caller falls back to the query. */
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

  /** Put back the value the handler originally produced. */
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
