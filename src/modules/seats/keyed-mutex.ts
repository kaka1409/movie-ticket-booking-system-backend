import { Injectable } from '@nestjs/common';

/**
 * Per-key async mutex — orders same-showtime read-modify-write callers
 * in-process. `SET NX` + rollback stay the cross-process arbiter (never
 * this class). Non-reentrant (same-key nesting deadlocks — split a
 * `…WithoutLock` helper instead). Rejections release; queue never poisoned.
 */
@Injectable()
export class KeyedMutex {
  private readonly tails = new Map<string, Promise<void>>();

  runExclusiveByKey<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const result = previous.then(operation);

    // Tail swallows rejections so one failure never blocks the next waiter
    // (caller still gets the error).
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(key, tail);

    void tail.then(() => {
      // Nobody queued behind us → drop the map entry (avoids unbounded growth)
      if (this.tails.get(key) === tail) this.tails.delete(key);
    });

    return result;
  }

  /** Number of keys with an in-flight or queued task — for tests/diagnostics. */
  get pendingKeys(): number {
    return this.tails.size;
  }
}
