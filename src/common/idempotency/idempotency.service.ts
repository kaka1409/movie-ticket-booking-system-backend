import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { AppException } from 'src/common/response/error.response';
import type { Prisma } from 'src/generated/prisma/client';
import {
  IDEMPOTENCY_KEY_PATTERN,
  IDEMPOTENCY_STALE_SECONDS,
  IDEMPOTENCY_TTL_SECONDS,
} from './constants';
import { IdempotencyRepository } from './idempotency.repository';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import type { IdempotencyClaim } from './types/idempotency-claim.type';

/**
 * Three-layer idempotency (the third, after the provider's request id and the
 * conditional `updateMany` at the write site): a client-supplied key pins one
 * request/response pair per user + route for 24 h.
 *
 * The row is inserted *before* the handler runs, so a concurrent duplicate is
 * rejected instead of executing twice — the unique index `(userId, route, key)`
 * is the arbiter, never a read-then-write.
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(
    private readonly repository: IdempotencyRepository,
    private readonly redisLock: RedisLockService,
  ) {}

  /**
   * Claim the `(userId, route, key)` slot before the handler runs. Returns
   * `fresh` (new row inserted — caller must `complete`/`release` it),
   * `replay` (same body already completed — replay the stored response), or
   * throws `422 IDEMPOTENCY_KEY_REUSED` / `409 IDEMPOTENCY_IN_PROGRESS`.
   * A stale `in_progress` lock may be taken over by exactly one caller.
   */
  async begin(input: {
    userId: string;
    route: string;
    key: string;
    requestHash: string;
  }): Promise<IdempotencyClaim> {
    this.assertKey(input.key);

    // Two passes: the winner may be purged between our insert and our read, in
    // which case the key is free again.
    for (let attempt = 0; attempt < 2; attempt++) {
      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + IDEMPOTENCY_TTL_SECONDS * 1000,
      );
      try {
        const created = await this.repository.create({
          userId: input.userId,
          route: input.route,
          key: input.key,
          requestHash: input.requestHash,
          status: 'in_progress',
          expiresAt,
        });
        return { kind: 'fresh', id: created.id };
      } catch (error) {
        if (!this.isUniqueViolation(error)) throw error;
      }

      const existing = await this.repository.getByKey(
        input.userId,
        input.route,
        input.key,
      );
      if (!existing) continue;

      if (existing.requestHash !== input.requestHash) {
        throw new AppException({
          code: ERROR_CODES.IDEMPOTENCY_KEY_REUSED,
          message:
            'Idempotency-Key was already used for a different request body',
          status: HttpStatus.UNPROCESSABLE_ENTITY,
        });
      }
      if (existing.status === 'completed') {
        return { kind: 'replay', response: existing.responseBody };
      }

      // Still running. Only a lock whose owner vanished (crash, timeout) may be
      // taken over, and the conditional update guarantees a single taker.
      const staleBefore = new Date(
        now.getTime() - IDEMPOTENCY_STALE_SECONDS * 1000,
      );
      const takeover = await this.repository.takeOver(
        existing.id,
        staleBefore,
        input.requestHash,
        expiresAt,
      );
      if (takeover.count === 1) {
        this.logger.warn(
          `takeover: stale lock route=${input.route} user=${input.userId}`,
        );
        return { kind: 'fresh', id: existing.id };
      }

      throw new AppException({
        code: ERROR_CODES.IDEMPOTENCY_IN_PROGRESS,
        message: 'A request with this Idempotency-Key is still in progress',
        status: HttpStatus.CONFLICT,
      });
    }

    throw new AppException({
      code: ERROR_CODES.IDEMPOTENCY_IN_PROGRESS,
      message: 'A request with this Idempotency-Key is still in progress',
      status: HttpStatus.CONFLICT,
    });
  }

  /**
   * The mutation already committed by now, so bookkeeping must never fail the
   * response: a lost write is logged and the key freed for a retry.
   */
  async complete(id: string, response: unknown): Promise<void> {
    try {
      await this.repository.complete(
        id,
        toJsonValue(response),
        new Date(Date.now() + IDEMPOTENCY_TTL_SECONDS * 1000),
      );
    } catch (error) {
      this.logger.error(
        `complete failed: id=${id} error=${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      await this.release(id);
    }
  }

  /** Handler threw: nothing happened, so the key is free for the client retry. */
  async release(id: string): Promise<void> {
    try {
      await this.repository.deleteById(id);
    } catch (error) {
      this.logger.error(
        `release failed: id=${id} error=${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  /** Hourly sweep of rows past `expiresAt`; the Redis lock keeps replicas from duplicating the delete. */
  @Cron(CronExpression.EVERY_HOUR)
  async purgeExpiredKeys(): Promise<void> {
    await this.redisLock.withLock(
      'cron:idempotency:purge-expired',
      600_000, // 10 minutes TTL
      async () => {
        const { count } = await this.repository.purgeExpired(new Date());
        if (count > 0)
          this.logger.log(`cleanup: ${count} expired idempotency keys`);
      },
    );
  }

  private assertKey(key: string): void {
    if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Idempotency-Key must be 8-255 printable ASCII characters',
        status: HttpStatus.BAD_REQUEST,
      });
    }
  }

  /** Structural P2002 check — keeps the generated client out of this service. */
  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}

/**
 * JSONB round trip: `Decimal`, `Date` and class instances are normalised to the
 * exact values the client already received, so a replay is byte-identical.
 */
function toJsonValue(value: unknown): Prisma.InputJsonValue {
  if (value === undefined) return {};
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
