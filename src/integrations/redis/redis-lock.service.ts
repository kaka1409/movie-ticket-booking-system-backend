import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

/**
 * Distributed lock using Redis SET NX with PX TTL.
 * Acquired lock must be manually released (no auto-release on token mismatch).
 */
@Injectable()
export class RedisLockService {
  private readonly logger = new Logger(RedisLockService.name);

  constructor(private readonly redis: RedisService) {}

  /**
   * Execute `fn` only if the lock is acquired. Returns null if lock is held by another instance.
   * @param key Lock key (e.g., `cron:auth:cleanup`)
   * @param ttlMs Lock TTL in milliseconds (must exceed expected fn duration)
   * @param fn Work to execute if lock acquired
   * @returns Result of `fn` or null if lock failed
   */
  async withLock<T>(
    key: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<T | null> {
    const client = this.redis.getRawRedisClient();
    const token = `${Date.now()}-${Math.random()}`;

    const acquired = await client.set(key, token, 'PX', ttlMs, 'NX');
    if (acquired !== 'OK') {
      this.logger.debug(`Lock not acquired: ${key}`);
      return null;
    }

    this.logger.debug(`Lock acquired: ${key} (ttl=${ttlMs}ms)`);
    try {
      return await fn();
    } finally {
      // Release only if we still own the lock (compare-and-delete)
      const script = `
        if redis.call("GET", KEYS[1]) == ARGV[1] then
          return redis.call("DEL", KEYS[1])
        else
          return 0
        end
      `;
      await client.eval(script, 1, key, token);
      this.logger.debug(`Lock released: ${key}`);
    }
  }
}
