import { Injectable } from '@nestjs/common';

/**
 * Per-key async mutex — serialises the read-modify-write sequence of callers
 * that mutate Redis seat holds for the same showtime.
 *
 * Why this exists: `SET NX` already makes each individual key claim atomic
 * *across* processes, but `PUT /seat-holds` is a sequence (snapshot → drop
 * stale seats → claim), so two requests from the same process still had to be
 * ordered. This mutex does that part; `SET NX` does the cross-process part.
 *
 * Properties:
 * - **Per key**: two showtimes never block each other; only same-showtime
 *   callers queue.
 * - **In-process only**: it is not a distributed lock. Correctness against
 *   other instances rests on `SET NX` + rollback, never on this class.
 * - **Non-reentrant**: calling `runExclusiveByKey(sameKey)` from inside a
 *   running `runExclusiveByKey(sameKey)` deadlocks (the inner call queues
 *   behind itself). Split the body into an `…WithoutLock` helper instead of
 *   nesting.
 * - **Failure releases**: a rejected task releases the lock; the next waiter
 *   runs normally (a rejection never poisons the queue).
 */
@Injectable()
export class KeyedMutex {
  /** Tail of the promise chain per key; removed as soon as it drains. */
  private readonly tails = new Map<string, Promise<void>>();

  runExclusiveByKey<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const result = previous.then(operation);

    // Swallow for the stored tail so a failing task does not reject the next
    // waiter, while the caller still receives the original rejection.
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
