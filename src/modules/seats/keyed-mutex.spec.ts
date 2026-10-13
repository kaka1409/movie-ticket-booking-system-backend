import { KeyedMutex } from './keyed-mutex';

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
/** Let queued microtasks settle (mutex bookkeeping runs on a microtask). */
const flush = () => sleep(0);

describe('KeyedMutex', () => {
  it('serialises tasks sharing a key, preserving order', async () => {
    const mutex = new KeyedMutex();
    const order: string[] = [];

    const task = (name: string, delay: number) =>
      mutex.runExclusiveByKey('showtime-1', async () => {
        order.push(`${name}:start`);
        await sleep(delay);
        order.push(`${name}:end`);
      });

    await Promise.all([task('a', 20), task('b', 1), task('c', 1)]);
    await flush();

    expect(order).toEqual([
      'a:start',
      'a:end',
      'b:start',
      'b:end',
      'c:start',
      'c:end',
    ]);
    expect(mutex.pendingKeys).toBe(0);
  });

  it('does not serialise tasks under different keys', async () => {
    const mutex = new KeyedMutex();
    let fastDone = false;

    const slow = mutex.runExclusiveByKey('slow', async () => {
      await sleep(50);
      // 'fast' finished while this one was still running → no shared lock
      expect(fastDone).toBe(true);
    });
    const fast = mutex.runExclusiveByKey('fast', async () => {
      await sleep(1);
      fastDone = true;
    });

    await Promise.all([slow, fast]);
    await flush();
    expect(mutex.pendingKeys).toBe(0);
  });

  it('propagates a rejection to its caller', async () => {
    const mutex = new KeyedMutex();

    await expect(
      mutex.runExclusiveByKey('boom', () => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom');
  });

  it('keeps the lock usable after a task rejects', async () => {
    const mutex = new KeyedMutex();

    await expect(
      mutex.runExclusiveByKey('x', () =>
        Promise.reject(new Error('first fails')),
      ),
    ).rejects.toThrow('first fails');

    await expect(
      mutex.runExclusiveByKey('x', () => Promise.resolve('second')),
    ).resolves.toBe('second');
    await flush();
    expect(mutex.pendingKeys).toBe(0);
  });

  it('returns the operation result', async () => {
    const mutex = new KeyedMutex();
    await expect(
      mutex.runExclusiveByKey('k', () => Promise.resolve(42)),
    ).resolves.toBe(42);
  });
});
