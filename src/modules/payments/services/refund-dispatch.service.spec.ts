import { RefundDispatchService } from './refund-dispatch.service';
import type { GatewayRefund } from '../interfaces/gateway-refund.interface';
import type { GatewayRefundRequest } from '../interfaces/gateway-refund-request.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';

// Collaborators are injected fakes — same convention as the sibling specs.
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));
// DI tokens only — the real modules pull the generated client / ESM config.
jest.mock('../payments.repository', () => ({
  PaymentsRepository: class PaymentsRepository {},
}));
jest.mock('../gateways/gateway.registry', () => ({
  PaymentGatewayRegistry: class PaymentGatewayRegistry {},
}));

type RefundStatus = 'pending' | 'processing' | 'succeeded' | 'failed';

interface StoreRow {
  id: string;
  paymentId: string;
  amount: number;
  status: RefundStatus;
  reason: string | null;
  attempts: number;
  updatedAt: Date;
  claimToken: string | null;
  providerRequestId: string | null;
  providerRefundId: string | null;
  failureReason: string | null;
  completedAt: Date | null;
  payment: {
    id: string;
    method: string;
    amount: number;
    transactionRef: string | null;
    providerTransactionId: string | null;
    vnpTransactionNo: string | null;
    vnpTransactionDate: string | null;
    bookingId: string;
    booking: {
      userId: string;
      ticket: { id: string } | null;
    };
  };
}

function storeRow(overrides: Partial<StoreRow> = {}): StoreRow {
  return {
    id: 'r-1',
    paymentId: 'pay-1',
    amount: 125000,
    status: 'pending',
    reason: 'user_cancelled',
    attempts: 0,
    updatedAt: new Date(),
    claimToken: null,
    providerRequestId: null,
    providerRefundId: null,
    failureReason: null,
    completedAt: null,
    payment: {
      id: 'p-1',
      method: 'simulated',
      amount: 125000,
      transactionRef: 'PS-ABCD1234',
      providerTransactionId: 'SIM-PS-ABCD1234',
      vnpTransactionNo: null,
      vnpTransactionDate: null,
      bookingId: 'b-1',
      booking: { userId: 'u-1', ticket: { id: 't-1' } },
    },
    ...overrides,
  };
}

const isEligible = (row: StoreRow, staleBefore: Date) =>
  row.status === 'pending' ||
  (row.status === 'processing' && row.updatedAt < staleBefore);

/**
 * In-memory refund outbox that enforces the SAME where-conditions the
 * repository's updateMany calls carry — claim needs an eligible status,
 * resolve needs `processing` AND the claim token. That is what makes the
 * fencing/crash tests below deterministic: they exercise the real contract,
 * not a mock that always says yes.
 */
function makeStore(rows: StoreRow[]) {
  const emails: unknown[] = [];
  return {
    rows,
    emails,
    getEligibleRefunds: jest.fn(
      (staleBefore: Date, limit: number): Promise<StoreRow[]> =>
        Promise.resolve(
          // Copies, like Prisma rows: the claim's `attempts` increment must
          // NOT leak back into the eligibility snapshot the service computed
          // its attempt number from.
          rows
            .filter((r) => isEligible(r, staleBefore))
            .slice(0, limit)
            .map((r) => ({ ...r, payment: { ...r.payment } })),
        ),
    ),
    claimRefund: jest.fn(
      (id: string, staleBefore: Date, claimToken: string) => {
        const row = rows.find((r) => r.id === id);
        if (!row || !isEligible(row, staleBefore)) {
          return Promise.resolve({ count: 0, attempts: null });
        }
        row.status = 'processing';
        row.claimToken = claimToken;
        row.providerRequestId = id;
        row.attempts += 1;
        row.updatedAt = new Date();
        // Like the repository: the claim returns the post-increment counter
        // read back by the fresh token — the authoritative attempt number.
        return Promise.resolve({ count: 1, attempts: row.attempts });
      },
    ),
    resolveRefund: jest.fn(
      (
        id: string,
        claimToken: string,
        data: {
          status?: RefundStatus;
          providerRefundId?: string | null;
          failureReason?: string | null;
          completedAt?: Date | null;
          attempts?: { increment: number };
        },
      ) => {
        const row = rows.find((r) => r.id === id);
        // The repository's WHERE: still processing AND still MY claim.
        if (
          !row ||
          row.status !== 'processing' ||
          row.claimToken !== claimToken
        ) {
          return Promise.resolve({ count: 0 });
        }
        if (data.status !== undefined) row.status = data.status;
        if (data.providerRefundId !== undefined) {
          row.providerRefundId = data.providerRefundId;
        }
        if (data.failureReason !== undefined) {
          row.failureReason = data.failureReason;
        }
        if (data.completedAt !== undefined) row.completedAt = data.completedAt;
        if (data.attempts?.increment) row.attempts += data.attempts.increment;
        row.updatedAt = new Date();
        return Promise.resolve({ count: 1 });
      },
    ),
    // The terminal resolve runs inside withTransaction: the fake just hands
    // the callback a client token the repo mocks ignore.
    withTransaction: <T>(fn: (client: unknown) => Promise<T>) =>
      fn({ __tx: true }),
    createEmailMessage: jest.fn((data: unknown) => {
      emails.push(data);
      return Promise.resolve({ id: 'em-1' });
    }),
  };
}

function gatewayStub(
  refundCalls: GatewayRefundRequest[],
  behavior: {
    result?: GatewayRefund;
    error?: Error;
    deferred?: {
      promise: Promise<GatewayRefund>;
    };
  } = {},
): PaymentGateway {
  return {
    provider: 'simulated',
    createPayment: () => Promise.reject(new Error('unused')),
    verifyIpn: () => {
      throw new Error('unused');
    },
    queryStatus: () => Promise.resolve(null),
    refund: (input) => {
      refundCalls.push(input);
      if (behavior.deferred) return behavior.deferred.promise;
      if (behavior.error) return Promise.reject(behavior.error);
      return Promise.resolve(
        behavior.result ?? {
          succeeded: true,
          providerRefundId: 'SIM-RFND-r-1',
          failureReason: null,
        },
      );
    },
  };
}

function harness(options: {
  rows?: StoreRow[];
  gateway?: PaymentGateway | null;
  store?: ReturnType<typeof makeStore>;
}) {
  const store = options.store ?? makeStore(options.rows ?? [storeRow()]);
  const refundCalls: GatewayRefundRequest[] = [];
  const gateway =
    options.gateway === undefined
      ? gatewayStub(refundCalls)
      : options.gateway === null
        ? null
        : options.gateway;
  const registry = {
    getGateway: jest.fn(() => gateway),
  };
  const lock = {
    withLock: <T>(_key: string, _ttl: number, fn: () => Promise<T>) => fn(),
  };
  const service = new RefundDispatchService(
    store as never,
    registry as never,
    lock as never,
  );
  return { service, store, registry, refundCalls };
}

/** Let the microtask queue run until `predicate` holds (bounded). */
async function flushUntil(predicate: () => boolean) {
  for (let i = 0; i < 100 && !predicate(); i++) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(predicate()).toBe(true);
}

describe('RefundDispatchService', () => {
  it('claims a pending refund and settles it on adapter success', async () => {
    const h = harness({});

    await h.service.dispatchRefunds();

    const row = h.store.rows[0];
    expect(h.store.claimRefund).toHaveBeenCalledWith(
      'r-1',
      expect.any(Date),
      expect.any(String),
    );
    expect(h.refundCalls).toEqual([
      {
        orderId: 'PS-ABCD1234',
        providerTransactionId: 'SIM-PS-ABCD1234',
        requestId: 'r-1',
        amount: 125000,
        description: 'PrimeSeat refund r-1',
        providerRefs: {
          transactionNo: null,
          transactionDate: null,
          originalAmount: 125000,
        },
      },
    ]);
    // Claim-time accounting: one claim, one attempt, fenced by the token.
    expect(row).toMatchObject({
      status: 'succeeded',
      attempts: 1,
      providerRequestId: 'r-1',
      providerRefundId: 'SIM-RFND-r-1',
    });
    expect(row.claimToken).not.toBeNull();
    expect(row.completedAt).toBeInstanceOf(Date);
  });

  it('skips a refund a twin worker claimed between read and claim', async () => {
    // The eligibility read returns the row, but a racer wins the claim first:
    // our claimRefund then matches 0 rows and nothing reaches the provider.
    const store = makeStore([storeRow()]);
    const realGet = store.getEligibleRefunds.getMockImplementation()!;
    store.getEligibleRefunds.mockImplementation(async (sb, lim) => {
      const rows = await realGet(sb, lim);
      for (const row of rows) await store.claimRefund(row.id, sb, 'twin-token');
      return rows;
    });
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0);
    expect(h.store.rows[0].claimToken).toBe('twin-token');
    expect(h.store.rows[0].attempts).toBe(1); // the twin's claim, not ours
  });

  it('marks a provider refusal as terminal failed, never retried', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      gateway: gatewayStub([], {
        result: {
          succeeded: false,
          providerRefundId: null,
          failureReason: 'insufficient balance',
        },
      }),
    });

    await h.service.dispatchRefunds();

    expect(h.store.rows[0]).toMatchObject({
      status: 'failed',
      providerRefundId: null,
      failureReason: 'insufficient balance',
    });
  });

  it('requeues a transport failure with the same request id', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      gateway: gatewayStub([], { error: new Error('socket hangup') }),
    });

    await h.service.dispatchRefunds();

    const row = h.store.rows[0];
    // Attempt counted at claim; requeue returns the row to pending for the
    // next tick with the SAME provider idempotency key.
    expect(row).toMatchObject({
      status: 'pending',
      attempts: 1,
      failureReason: 'socket hangup',
    });
    expect(row.providerRequestId).toBe('r-1');
  });

  it('recovers a crashed claim: stale processing row is re-claimed and retried', async () => {
    // Worker died after claiming: row sits `processing` with a stale lease.
    const crashed = storeRow({
      status: 'processing',
      attempts: 1,
      claimToken: 'dead-worker-token',
      updatedAt: new Date(Date.now() - 10 * 60 * 1000),
    });
    const h = harness({ rows: [crashed] });

    await h.service.dispatchRefunds();

    const row = h.store.rows[0];
    expect(h.refundCalls).toHaveLength(1);
    expect(h.refundCalls[0].requestId).toBe('r-1');
    // The crash burned one attempt at claim; recovery burned the second.
    expect(row).toMatchObject({ status: 'succeeded', attempts: 2 });
    expect(row.claimToken).not.toBe('dead-worker-token');
  });

  it('re-calls the provider with the same request id after a crash post-dispatch', async () => {
    // Ambiguous outcome: the provider MAY have executed before the worker
    // died. The recovery claim must reuse requestId = refund.id so the
    // provider collapses the retry into the same refund.
    const row = storeRow();
    const store = makeStore([row]);
    const lock = {
      withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
    };
    const callsA: GatewayRefundRequest[] = [];
    const callsB: GatewayRefundRequest[] = [];
    const serviceA = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub(callsA, {
            deferred: {
              promise: new Promise<GatewayRefund>(() => undefined),
            },
          }),
      } as never,
      lock as never,
    );
    const serviceB = new RefundDispatchService(
      store as never,
      { getGateway: () => gatewayStub(callsB) } as never,
      lock as never,
    );

    void serviceA.dispatchRefunds(); // hangs inside the provider call = crash
    await flushUntil(() => callsA.length === 1);
    // Lease expires; the next worker re-claims and re-dispatches.
    row.updatedAt = new Date(Date.now() - 10 * 60 * 1000);
    await serviceB.dispatchRefunds();

    expect(callsB).toHaveLength(1);
    expect(callsB[0].requestId).toBe('r-1'); // same idempotency key
    expect(callsB[0].requestId).toBe(callsA[0].requestId);
    expect(row).toMatchObject({ status: 'succeeded', attempts: 2 });
  });

  it('fails permanently on the claim after the attempt cap, without a provider call', async () => {
    // attempts counts claims: 10 claims already happened (mix of crashes and
    // transport errors). The next claim is the (MAX+1)-th — terminal.
    const h = harness({ rows: [storeRow({ attempts: 10 })] });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0);
    expect(h.store.rows[0]).toMatchObject({
      status: 'failed',
      attempts: 11,
      failureReason: expect.stringContaining('attempts exhausted') as string,
    });
  });

  it('still dispatches on the claim AT the cap, then fails the next one', async () => {
    // attempts=9 → this claim is attempt 10 (allowed) → provider throws →
    // requeue. Next tick: claim 11 → terminal, no provider call.
    const store = makeStore([storeRow({ attempts: 9 })]);
    const calls: GatewayRefundRequest[] = [];
    const h = harness({
      store,
      gateway: gatewayStub(calls, { error: new Error('still down') }),
    });

    await h.service.dispatchRefunds();
    expect(store.rows[0].status).toBe('pending');
    expect(store.rows[0].attempts).toBe(10);
    expect(calls).toHaveLength(1);

    await h.service.dispatchRefunds();
    expect(calls).toHaveLength(1); // no 11th provider call
    expect(store.rows[0]).toMatchObject({ status: 'failed', attempts: 11 });
  });

  it('uses the claim-time attempt count, not a stale eligibility snapshot', async () => {
    // Overlapping dispatches: the row really sits at attempts=10 (the cap
    // boundary), but THIS worker's eligibility snapshot was taken earlier and
    // still says 9. The old snapshot math would dispatch an 11th provider
    // call; the claim's read-back must see 11 and terminate instead.
    const store = makeStore([storeRow({ attempts: 10 })]);
    const realGet = store.getEligibleRefunds.getMockImplementation()!;
    store.getEligibleRefunds.mockImplementation(async (sb, lim) => {
      const rows = await realGet(sb, lim);
      // Simulate the stale snapshot: one fewer attempt than the DB holds.
      return rows.map((r) => ({ ...r, attempts: r.attempts - 1 }));
    });
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0); // cap decided on DB value: 11 > 10
    expect(store.rows[0]).toMatchObject({
      status: 'failed',
      attempts: 11,
      failureReason: expect.stringContaining('attempts exhausted') as string,
    });
  });

  it('overlapping dispatches: the second claim gets the next authoritative attempt', async () => {
    // Two dispatch executions overlap (lock TTL expired mid-batch). Worker A
    // claims and hangs in the provider call; after the lease goes stale,
    // worker B re-claims — its attempt number comes from the DB (2), not
    // from either stale snapshot (which both read 0).
    const row = storeRow();
    const store = makeStore([row]);
    const lock = {
      withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
    };
    const callsA: GatewayRefundRequest[] = [];
    const callsB: GatewayRefundRequest[] = [];
    const serviceA = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub(callsA, {
            deferred: { promise: new Promise<GatewayRefund>(() => undefined) },
          }),
      } as never,
      lock as never,
    );
    const serviceB = new RefundDispatchService(
      store as never,
      { getGateway: () => gatewayStub(callsB) } as never,
      lock as never,
    );

    void serviceA.dispatchRefunds(); // hangs = crashed/overlapped worker
    await flushUntil(() => callsA.length === 1);
    expect(row.attempts).toBe(1);

    // While A is still "running", B's eligibility snapshot ALSO sees the
    // stale-processing row once the lease expires.
    row.updatedAt = new Date(Date.now() - 10 * 60 * 1000);
    await serviceB.dispatchRefunds();

    expect(callsB).toHaveLength(1);
    expect(row).toMatchObject({ status: 'succeeded', attempts: 2 });
    // B's claim minted a new token — A is fenced out of every later write.
    expect(row.claimToken).not.toBeNull();
  });

  it('a stale worker cannot overwrite the result of the worker that re-claimed', async () => {
    // THE fencing scenario: A claims, its lease expires mid-call, B re-claims
    // with a new token and resolves. A's late resolve must match 0 rows.
    const row = storeRow();
    const store = makeStore([row]);
    let resolveA!: (value: GatewayRefund) => void;
    const gateAPromise = new Promise<GatewayRefund>((resolve) => {
      resolveA = resolve;
    });
    const callsA: GatewayRefundRequest[] = [];
    const serviceA = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub(callsA, { deferred: { promise: gateAPromise } }),
      } as never,
      {
        withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
      } as never,
    );
    const serviceB = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub([], {
            result: {
              succeeded: true,
              providerRefundId: 'B-refund',
              failureReason: null,
            },
          }),
      } as never,
      {
        withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
      } as never,
    );

    const pendingA = serviceA.dispatchRefunds();
    await flushUntil(() => callsA.length === 1);
    expect(row.status).toBe('processing');
    const tokenA = row.claimToken;
    expect(tokenA).not.toBeNull();

    // A's lease expires while its provider call is still in flight.
    row.updatedAt = new Date(Date.now() - 10 * 60 * 1000);
    await serviceB.dispatchRefunds();
    expect(row).toMatchObject({
      status: 'succeeded',
      providerRefundId: 'B-refund',
      attempts: 2,
    });
    expect(row.claimToken).not.toBe(tokenA);

    // A's provider call finally returns — its resolve is fenced out.
    resolveA({
      succeeded: true,
      providerRefundId: 'A-refund',
      failureReason: null,
    });
    await pendingA;

    expect(row.status).toBe('succeeded');
    expect(row.providerRefundId).toBe('B-refund'); // B's result stands
  });

  it('a stale worker cannot requeue a refund the new owner already resolved', async () => {
    const row = storeRow();
    const store = makeStore([row]);
    let rejectA!: (error: Error) => void;
    const gateAPromise = new Promise<GatewayRefund>((_resolve, reject) => {
      rejectA = reject;
    });
    const callsA: GatewayRefundRequest[] = [];
    const serviceA = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub(callsA, { deferred: { promise: gateAPromise } }),
      } as never,
      {
        withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
      } as never,
    );
    const serviceB = new RefundDispatchService(
      store as never,
      {
        getGateway: () =>
          gatewayStub([], {
            result: {
              succeeded: true,
              providerRefundId: 'B-refund',
              failureReason: null,
            },
          }),
      } as never,
      {
        withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
      } as never,
    );

    const pendingA = serviceA.dispatchRefunds();
    await flushUntil(() => callsA.length === 1);
    row.updatedAt = new Date(Date.now() - 10 * 60 * 1000);
    await serviceB.dispatchRefunds();
    expect(row.status).toBe('succeeded');

    // A's call fails late: its requeue must NOT resurrect the resolved row.
    rejectA(new Error('late timeout'));
    await pendingA;

    expect(row.status).toBe('succeeded');
    expect(row.failureReason).toBeNull();
  });

  it('fails when the payment has no provider order id', async () => {
    const store = makeStore([
      storeRow({
        payment: {
          ...storeRow().payment,
          transactionRef: null,
          providerTransactionId: null,
        },
      }),
    ]);
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0);
    expect(h.store.rows[0]).toMatchObject({
      status: 'failed',
      failureReason: expect.stringContaining('transactionRef') as string,
    });
  });

  it('fails when no adapter is configured for the payment method', async () => {
    const h = harness({ gateway: null });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0);
    expect(h.store.rows[0]).toMatchObject({
      status: 'failed',
      failureReason: expect.stringContaining('no adapter') as string,
    });
  });

  it('carries the stored VNPay refund handles to the gateway', async () => {
    const h = harness({
      rows: [
        storeRow({
          payment: {
            ...storeRow().payment,
            method: 'vnpay',
            providerTransactionId: '14000001',
            vnpTransactionNo: '14000001',
            vnpTransactionDate: '20261022100500',
          },
        }),
      ],
    });

    await h.service.dispatchRefunds();

    expect(h.refundCalls[0].providerRefs).toEqual({
      transactionNo: '14000001',
      transactionDate: '20261022100500',
      originalAmount: 125000,
    });
  });

  it('processes every eligible refund in the batch', async () => {
    const store = makeStore([
      storeRow(),
      storeRow({ id: 'r-2', payment: { ...storeRow().payment, id: 'p-2' } }),
    ]);
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(h.refundCalls.map((call) => call.requestId)).toEqual(['r-1', 'r-2']);
    expect(store.rows.map((r) => r.status)).toEqual(['succeeded', 'succeeded']);
  });

  it('enqueues a refund_status email when the refund succeeds', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(store.emails).toHaveLength(1);
    const message = store.emails[0] as {
      userId: string;
      bookingId: string;
      kind: string;
      payload: Record<string, unknown>;
    };
    expect(message).toMatchObject({
      userId: 'u-1',
      bookingId: 'b-1',
      kind: 'refund_status',
    });
    expect(message.payload).toMatchObject({
      refundId: 'r-1',
      paymentId: 'pay-1',
      bookingId: 'b-1',
      ticketId: 't-1',
      amount: 125000,
      outcome: 'succeeded',
      reason: 'user_cancelled',
      transactionRef: 'PS-ABCD1234',
    });
    expect(typeof message.payload.occurredAt).toBe('string');
  });

  it('enqueues refund_status with outcome failed when the provider refuses', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      gateway: gatewayStub([], {
        result: {
          succeeded: false,
          providerRefundId: null,
          failureReason: 'insufficient balance',
        },
      }),
    });

    await h.service.dispatchRefunds();

    expect(store.rows[0].status).toBe('failed');
    expect(store.emails).toHaveLength(1);
    const message = store.emails[0] as {
      payload: Record<string, unknown>;
    };
    expect(message.payload).toMatchObject({
      outcome: 'failed',
      failureReason: 'insufficient balance',
    });
  });

  it('enqueues refund_status when a terminal fail needs no provider call', async () => {
    const store = makeStore([
      storeRow({
        payment: {
          ...storeRow().payment,
          transactionRef: null,
          providerTransactionId: null,
        },
      }),
    ]);
    const h = harness({ store });

    await h.service.dispatchRefunds();

    expect(h.refundCalls).toHaveLength(0);
    expect(store.emails).toHaveLength(1);
    const message = store.emails[0] as {
      payload: Record<string, unknown>;
    };
    expect(message.payload).toMatchObject({ outcome: 'failed' });
  });

  it('sends no email while the attempt is requeued pending', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      gateway: gatewayStub([], { error: new Error('socket hangup') }),
    });

    await h.service.dispatchRefunds();

    expect(store.rows[0].status).toBe('pending');
    expect(store.emails).toHaveLength(0);
  });
});
