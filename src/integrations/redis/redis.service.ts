import {
  HttpStatus,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { AppException } from '../../common/response/error.response';

/** Error markers that mean "the socket is gone", not "this command is wrong". */
const CONNECTION_ERROR =
  /(connection is closed|stream isn't writeable|max retries per request|connection in unknown state|connect ECONNREFUSED|connect ETIMEDOUT|Connection is closed)/i;

/**
 * Redis is a **hard dependency for seat holds**: there is no DB fallback, so
 * when it is unreachable every hold endpoint answers 503
 * (`SERVICE_UNAVAILABLE`) immediately instead of queueing commands behind a
 * dead socket or falling back to PostgreSQL.
 *
 * It is a *soft* dependency for the response cache — `CacheInterceptor`
 * swallows failures and just runs the query.
 *
 * Availability rules baked in here:
 *  - `enableOfflineQueue: false` + `maxRetriesPerRequest: 1` → commands issued
 *    while disconnected reject at once (fail fast) instead of hanging.
 *  - Boot never crashes: the client keeps retrying in the background, so a
 *    developer without Redis still gets the rest of the API.
 *  - Key enumeration uses `SCAN`, never `KEYS` (O(N) blocking the server).
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(config: ConfigService) {
    const password = config.get<string>('REDIS_PASSWORD');

    this.client = new Redis({
      host: config.get<string>('REDIS_HOST'),
      port: config.get<number>('REDIS_PORT'),
      db: config.get<number>('REDIS_DB'),
      ...(password ? { password } : {}),
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 3_000,
      // Back off, but never give up — the app must recover on its own
      retryStrategy: (attempt: number) => Math.min(attempt * 200, 5_000),
    });

    let lastErrorMessage: string | null = null;
    this.client.on('error', (error: Error) => {
      // Deduplicate: ioredis re-emits the same ECONNREFUSED every backoff tick
      const message = error?.message ?? 'unknown error';
      if (message === lastErrorMessage) return;
      lastErrorMessage = message;
      this.logger.error(
        `Redis unavailable (${message}) — seat-hold endpoints return 503 until it reconnects`,
      );
    });
    this.client.on('ready', () => {
      lastErrorMessage = null;
      this.logger.log('Redis connected');
    });
  }

  // ---------------------------------------------------------------- reads

  async get(key: string): Promise<string | null> {
    return this.runRedisCommand(() => this.client.get(key));
  }

  /**
   * Keys matching a glob, via cursor `SCAN` (safe to run on a live server).
   * May repeat a key under concurrent writes — callers treat it as a set.
   */
  async scanKeys(pattern: string): Promise<string[]> {
    return this.runRedisCommand(async () => {
      const keys: string[] = [];
      let cursor = '0';
      do {
        const [next, batch] = await this.client.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          200,
        );
        cursor = next;
        keys.push(...batch);
      } while (cursor !== '0');
      return keys;
    });
  }

  async getMany(keys: string[]): Promise<(string | null)[]> {
    if (keys.length === 0) return [];
    return this.runRedisCommand(() => this.client.mget(keys));
  }

  /** Remaining TTL in seconds: `-2` when the key is missing, `-1` when no TTL. */
  async getTimeToLive(key: string): Promise<number> {
    return this.runRedisCommand(() => this.client.ttl(key));
  }

  async exists(key: string): Promise<number> {
    return this.runRedisCommand(() => this.client.exists(key));
  }

  // --------------------------------------------------------------- writes

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    await this.runRedisCommand(() =>
      ttlSeconds
        ? this.client.setex(key, ttlSeconds, value)
        : this.client.set(key, value),
    );
  }

  /** `SET key value NX EX ttl` → true when the key did not exist yet. */
  async setNx(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const result = await this.runRedisCommand(() =>
      this.client.set(key, value, 'EX', ttlSeconds, 'NX'),
    );
    return result === 'OK';
  }

  async setMany(keyValuePairs: Record<string, string>): Promise<void> {
    const entries = Object.entries(keyValuePairs);
    if (entries.length === 0) return;
    await this.runRedisCommand(() => this.client.mset(keyValuePairs));
  }

  async expire(key: string, ttlSeconds: number): Promise<number> {
    return this.runRedisCommand(() => this.client.expire(key, ttlSeconds));
  }

  async delete(key: string): Promise<number> {
    return this.runRedisCommand(() => this.client.del(key));
  }

  async deleteMultiple(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    return this.runRedisCommand(() => this.client.del(...keys));
  }

  // ------------------------------------------------------------ liveness

  /** For `/health` — rejects (→ 503 probe) when Redis is unreachable. */
  async ping(): Promise<string> {
    return this.runRedisCommand(() => this.client.ping());
  }

  /** `config.get('REDIS_HOST')` etc. are normalised by `env.validation`. */
  describeConnection(): string {
    const options = this.client.options;
    return `${options.host}:${options.port}/${options.db ?? 0}`;
  }

  /**
   * Escape hatch for ioredis-specific commands the wrapper does not expose.
   * Bypasses the 503 translation — prefer the typed methods above.
   */
  getRawRedisClient(): Redis {
    return this.client;
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  // -------------------------------------------------------------- helpers

  /**
   * Guard every command: refuse early while the socket is not ready, and turn
   * a mid-flight disconnect into the same 503 instead of leaking ENOTFOUND.
   */
  private async runRedisCommand<T>(operation: () => Promise<T>): Promise<T> {
    if (this.client.status !== 'ready') {
      throw this.buildServiceUnavailableError();
    }
    try {
      return await operation();
    } catch (error) {
      if (error instanceof AppException) throw error;
      if (error instanceof Error && CONNECTION_ERROR.test(error.message)) {
        throw this.buildServiceUnavailableError();
      }
      throw error;
    }
  }

  private buildServiceUnavailableError(): AppException {
    return new AppException({
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
      message: 'Seat holds are temporarily unavailable — please retry shortly',
      status: HttpStatus.SERVICE_UNAVAILABLE,
    });
  }
}
