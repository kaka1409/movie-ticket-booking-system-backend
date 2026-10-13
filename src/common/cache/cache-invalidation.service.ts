import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../integrations/redis/redis.service';

/**
 * Invalidates `@Cache`-decorated responses by namespace.
 *
 * A cache key is `cache:{prefix}:{path}?{query}` (see `CacheInterceptor`), and
 * every `@Cache` prefix starts with its namespace — `movies:list` lives under
 * `movies`, `showtimes:dates` under `showtimes`. Passing a namespace therefore
 * drops every cached response of that family, regardless of query parameters.
 *
 * Why delete-by-prefix and not a generation counter: a counter is O(1) but
 * another instance holding a stale generation in memory would keep serving
 * old entries for a while. Scanning the (small, TTL-bounded) keyspace reads
 * the truth every time, so invalidation is correct across instances.
 *
 * Always best-effort: if Redis is unreachable we log and move on. Every cached
 * route also carries a TTL (≤ 30 min), so a skipped pass only delays an update,
 * it never makes it permanent.
 */
@Injectable()
export class CacheInvalidationService {
  private readonly logger = new Logger(CacheInvalidationService.name);

  constructor(private readonly redis: RedisService) {}

  async invalidateNamespaces(...namespaces: string[]): Promise<void> {
    for (const namespace of namespaces) {
      const pattern = `cache:${namespace}:*`;
      try {
        const keys = await this.redis.scanKeys(pattern);
        if (keys.length === 0) continue;
        const deleted = await this.redis.deleteMultiple(...keys);
        this.logger.debug(
          `invalidated ${deleted} cached response(s) matching ${pattern}`,
        );
      } catch (error) {
        this.logger.warn(
          `cache invalidation skipped for ${pattern}: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }
  }
}
