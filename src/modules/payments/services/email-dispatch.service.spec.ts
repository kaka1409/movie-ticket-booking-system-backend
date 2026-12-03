import { EmailDispatchService } from './email-dispatch.service';
import type { BookingETicketPayload } from '../types/eticket-payload.type';
import type { RefundStatusPayload } from '../types/refund-status-payload.type';

// Collaborators are injected fakes — same convention as the sibling specs.
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));
// DI tokens only — the real modules pull the generated client / ESM config.
jest.mock('../payments.repository', () => ({
  PaymentsRepository: class PaymentsRepository {},
}));
jest.mock('src/integrations/mail/mail.service', () => ({
  MailService: class MailService {},
}));

type EmailStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';

interface StoreRow {
  id: string;
  kind: string;
  payload: unknown;
  status: EmailStatus;
  attempts: number;
  updatedAt: Date;
  claimToken: string | null;
  providerMessageId: string | null;
  failureReason: string | null;
  completedAt: Date | null;
  user: { email: string };
}

function eticketPayload(
  overrides: Partial<BookingETicketPayload> = {},
): BookingETicketPayload {
  return {
    movieTitle: 'Dune: Part Two',
    cinemaName: 'PrimeSeat Landmark 81',
    roomName: 'Phòng 1',
    seatLabels: ['A5', 'A6'],
    showtimeDate: '2026-01-15',
    showtimeStart: '19:30',
    totalAmount: 125000,
    ticketId: 't-1',
    bookingId: 'b-1',
    bookingReference: 'PS-ABCD1234',
    ...overrides,
  };
}

function refundStatusPayload(
  overrides: Partial<RefundStatusPayload> = {},
): RefundStatusPayload {
  return {
    refundId: 'rf-1',
    paymentId: 'pay-1',
    bookingId: 'b-1',
    ticketId: 't-1',
    amount: 125000,
    outcome: 'succeeded',
    reason: 'user_cancelled',
    failureReason: null,
    providerRefundId: 'SIM-RFND-rf-1',
    transactionRef: 'PS-ABCD1234',
    occurredAt: '2026-10-23T03:30:00.000Z',
    ...overrides,
  };
}

function storeRow(overrides: Partial<StoreRow> = {}): StoreRow {
  return {
    id: 'em-1',
    kind: 'booking_eticket',
    payload: eticketPayload(),
    status: 'PENDING',
    attempts: 0,
    updatedAt: new Date(),
    claimToken: null,
    providerMessageId: null,
    failureReason: null,
    completedAt: null,
    user: { email: 'viewer@example.com' },
    ...overrides,
  };
}

const isEligible = (row: StoreRow, staleBefore: Date) =>
  row.status === 'PENDING' ||
  (row.status === 'PROCESSING' && row.updatedAt < staleBefore);

/**
 * In-memory email outbox enforcing the SAME where-conditions the
 * repository's updateMany calls carry — claim needs an eligible status,
 * resolve needs `PROCESSING` AND the claim token. That is what makes the
 * fencing/crash tests below deterministic.
 */
function makeStore(rows: StoreRow[]) {
  return {
    rows,
    getEligibleEmailMessages: jest.fn(
      (staleBefore: Date, limit: number): Promise<StoreRow[]> =>
        Promise.resolve(
          rows
            .filter((r) => isEligible(r, staleBefore))
            .slice(0, limit)
            .map((r) => ({ ...r, user: { ...r.user }, payload: r.payload })),
        ),
    ),
    claimEmailMessage: jest.fn(
      (id: string, staleBefore: Date, claimToken: string) => {
        const row = rows.find((r) => r.id === id);
        if (!row || !isEligible(row, staleBefore)) {
          return Promise.resolve({ count: 0, attempts: null });
        }
        row.status = 'PROCESSING';
        row.claimToken = claimToken;
        row.attempts += 1;
        row.updatedAt = new Date();
        return Promise.resolve({ count: 1, attempts: row.attempts });
      },
    ),
    resolveEmailMessage: jest.fn(
      (
        id: string,
        claimToken: string,
        data: {
          status?: EmailStatus;
          providerMessageId?: string | null;
          failureReason?: string | null;
          completedAt?: Date | null;
        },
      ) => {
        const row = rows.find((r) => r.id === id);
        // The repository's WHERE: still processing AND still MY claim.
        if (
          !row ||
          row.status !== 'PROCESSING' ||
          row.claimToken !== claimToken
        ) {
          return Promise.resolve({ count: 0 });
        }
        if (data.status !== undefined) row.status = data.status;
        if (data.providerMessageId !== undefined) {
          row.providerMessageId = data.providerMessageId;
        }
        if (data.failureReason !== undefined) {
          row.failureReason = data.failureReason;
        }
        if (data.completedAt !== undefined) row.completedAt = data.completedAt;
        row.updatedAt = new Date();
        return Promise.resolve({ count: 1 });
      },
    ),
  };
}

function harness(options: {
  rows?: StoreRow[];
  send?: jest.Mock;
  store?: ReturnType<typeof makeStore>;
}) {
  const store = options.store ?? makeStore(options.rows ?? [storeRow()]);
  const send =
    options.send ??
    jest.fn(() =>
      Promise.resolve({ success: true, providerMessageId: 're_123' }),
    );
  const mail = { sendEmail: send };
  const lock = {
    withLock: <T>(_key: string, _ttl: number, fn: () => Promise<T>) => fn(),
  };
  const config = { get: () => 'http://fe.test' };
  const service = new EmailDispatchService(
    store as never,
    mail as never,
    lock as never,
    config as never,
  );
  return { service, store, send };
}

describe('EmailDispatchService', () => {
  it('claims a pending message, renders the e-ticket and marks it SUCCEEDED', async () => {
    const h = harness({});

    await h.service.dispatchEmails();

    const row = h.store.rows[0];
    expect(h.store.claimEmailMessage).toHaveBeenCalledWith(
      'em-1',
      expect.any(Date),
      expect.any(String),
    );
    expect(h.send).toHaveBeenCalledTimes(1);
    const sentCall = h.send.mock.calls[0] as unknown as [
      {
        to: string;
        subject: string;
        html: string;
        text: string;
        idempotencyKey?: string;
      },
    ];
    const sent = sentCall[0];
    expect(sent.to).toBe('viewer@example.com');
    expect(sent.subject).toContain('Dune: Part Two');
    // vi-VN money + date rendering happens at send time.
    expect(sent.html).toContain('125.000');
    expect(sent.html).toContain('A5, A6');
    expect(sent.html).toContain('http://fe.test/tickets/t-1');
    // The row id is the provider idempotency key.
    expect(sent.idempotencyKey).toBe('em-1');
    expect(row).toMatchObject({
      status: 'SUCCEEDED',
      attempts: 1,
      providerMessageId: 're_123',
      failureReason: null,
    });
    expect(row.claimToken).not.toBeNull();
    expect(row.completedAt).toBeInstanceOf(Date);
  });

  it('skips a message a twin worker claimed between read and claim', async () => {
    const store = makeStore([storeRow()]);
    const realGet = store.getEligibleEmailMessages.getMockImplementation()!;
    store.getEligibleEmailMessages.mockImplementation(async (sb, lim) => {
      const rows = await realGet(sb, lim);
      for (const row of rows)
        await store.claimEmailMessage(row.id, sb, 'twin-token');
      return rows;
    });
    const h = harness({ store });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0].claimToken).toBe('twin-token');
    expect(h.store.rows[0].attempts).toBe(1); // the twin's claim, not ours
  });

  it('requeues a provider refusal back to PENDING with the error recorded', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      send: jest.fn(() =>
        Promise.resolve({ success: false, error: 'rate limited' }),
      ),
    });

    await h.service.dispatchEmails();

    expect(h.store.rows[0]).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      failureReason: 'rate limited',
    });
  });

  it('requeues a thrown transport error the same way', async () => {
    const store = makeStore([storeRow()]);
    const h = harness({
      store,
      send: jest.fn(() => Promise.reject(new Error('socket hangup'))),
    });

    await h.service.dispatchEmails();

    expect(h.store.rows[0]).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      failureReason: 'socket hangup',
    });
  });

  it('recovers a crashed claim: stale PROCESSING row is re-claimed and retried', async () => {
    const crashed = storeRow({
      status: 'PROCESSING',
      attempts: 1,
      claimToken: 'dead-worker-token',
      updatedAt: new Date(Date.now() - 10 * 60 * 1000),
    });
    const h = harness({ rows: [crashed] });

    await h.service.dispatchEmails();

    const row = h.store.rows[0];
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(row).toMatchObject({ status: 'SUCCEEDED', attempts: 2 });
    expect(row.claimToken).not.toBe('dead-worker-token');
  });

  it('fails permanently on the claim after the attempt cap, without a send', async () => {
    const h = harness({ rows: [storeRow({ attempts: 8 })] });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0]).toMatchObject({
      status: 'FAILED',
      attempts: 9,
      failureReason: expect.stringContaining('attempts exhausted') as string,
    });
  });

  it('fails an unknown kind as terminal — retrying cannot invent a template', async () => {
    const h = harness({
      rows: [storeRow({ kind: 'promo_blast' })],
    });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0]).toMatchObject({
      status: 'FAILED',
      attempts: 1,
      failureReason: 'unknown kind "promo_blast"',
    });
  });

  it('fails a corrupt payload instead of guessing at the template inputs', async () => {
    const h = harness({
      rows: [storeRow({ payload: { movieTitle: 42 } })],
    });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0]).toMatchObject({
      status: 'FAILED',
      failureReason: 'unreadable booking_eticket payload',
    });
  });

  it('a stale worker cannot overwrite the result of the worker that re-claimed', async () => {
    // A claims, its lease expires mid-send, B re-claims with a new token and
    // resolves. A's late resolve must match 0 rows — B's result stands.
    const row = storeRow();
    const store = makeStore([row]);
    let resolveSend!: (value: {
      success: boolean;
      providerMessageId?: string;
    }) => void;
    const gatePromise = new Promise<{ success: boolean }>((resolve) => {
      resolveSend = resolve;
    });
    const sendA = jest.fn(() => gatePromise);
    const lock = {
      withLock: <T>(_k: string, _t: number, fn: () => Promise<T>) => fn(),
    };
    const config = { get: () => 'http://fe.test' };
    const serviceA = new EmailDispatchService(
      store as never,
      { sendEmail: sendA } as never,
      lock as never,
      config as never,
    );
    const hB = harness({
      store,
      send: jest.fn(() =>
        Promise.resolve({ success: true, providerMessageId: 'B-msg' }),
      ),
    });

    const pendingA = serviceA.dispatchEmails();
    // Wait until A is inside the send call.
    for (let i = 0; i < 100 && sendA.mock.calls.length === 0; i++) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect(sendA).toHaveBeenCalledTimes(1);
    expect(row.status).toBe('PROCESSING');
    const tokenA = row.claimToken;
    expect(tokenA).not.toBeNull();

    // A's lease expires while its send is still in flight.
    row.updatedAt = new Date(Date.now() - 10 * 60 * 1000);
    await hB.service.dispatchEmails();
    expect(row).toMatchObject({
      status: 'SUCCEEDED',
      providerMessageId: 'B-msg',
      attempts: 2,
    });
    expect(row.claimToken).not.toBe(tokenA);

    // A's send finally returns — its resolve is fenced out.
    resolveSend({ success: true, providerMessageId: 'A-msg' });
    await pendingA;

    expect(row.status).toBe('SUCCEEDED');
    expect(row.providerMessageId).toBe('B-msg'); // B's result stands
  });

  it('renders and sends a refund_status message', async () => {
    const h = harness({
      rows: [
        storeRow({
          kind: 'refund_status',
          payload: refundStatusPayload(),
        }),
      ],
    });

    await h.service.dispatchEmails();

    expect(h.send).toHaveBeenCalledTimes(1);
    const sentCall = h.send.mock.calls[0] as unknown as [
      { subject: string; html: string; text: string },
    ];
    const sent = sentCall[0];
    expect(sent.subject).toContain('Hoàn tiền');
    expect(sent.html).toContain('125.000');
    expect(sent.html).toContain('PS-ABCD1234');
    expect(sent.html).toContain('http://fe.test/tickets/t-1');
    expect(h.store.rows[0].status).toBe('SUCCEEDED');
  });

  it('fails a refund_status message with an unreadable payload', async () => {
    const h = harness({
      rows: [
        storeRow({
          kind: 'refund_status',
          payload: { refundId: 'rf-1' },
        }),
      ],
    });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0]).toMatchObject({
      status: 'FAILED',
      failureReason: 'unreadable refund_status payload',
    });
  });

  it('still fails an unknown kind terminally', async () => {
    const h = harness({
      rows: [storeRow({ kind: 'marketing_blast', payload: {} })],
    });

    await h.service.dispatchEmails();

    expect(h.send).not.toHaveBeenCalled();
    expect(h.store.rows[0]).toMatchObject({
      status: 'FAILED',
      failureReason: 'unknown kind "marketing_blast"',
    });
  });
});
