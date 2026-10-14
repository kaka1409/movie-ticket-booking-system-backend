import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../integrations/redis/redis.service';

/**
 * Drop `@Cache` responses by namespace (`cache:{prefix}:…`; every `@Cache`
 * prefix starts with its namespace, so one pattern clears the family incl.
 * all queries). Delete-by-prefix (not generation counter) so all instances
 * see truth. Best-effort: on Redis failure log + continue — per-route TTL
 * ≤30min bounds staleness.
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
