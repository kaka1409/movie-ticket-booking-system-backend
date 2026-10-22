import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { PaymentIntentService } from './payment-intent.service';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import type { CreateGatewayPaymentInput } from '../interfaces/create-gateway-payment-input.interface';
import type { GatewayPayment } from '../types/gateway-payment.type';

// ESM-only modules cannot load under jest; collaborators are injected fakes.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

const NOW = new Date('2026-10-22T09:00:00.000Z');
const WINDOW_END = new Date('2026-10-22T09:10:00.000Z');

function showtime(minutesOut = 180) {
  const { date, startTime } = showtimeStartingInMinutes(minutesOut);
  return { date, startTime };
}

function bookingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b-1',
    userId: 'u-1',
    status: 'pending',
    totalPrice: 100000,
    expiresAt: WINDOW_END,
    showtime: showtime(),
    ...overrides,
  };
}

function paymentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    bookingId: 'b-1',
    method: 'momo',
    amount: 100000,
    status: 'pending',
    reason: null,
    transactionRef: 'PS-ABCD1234',
    providerRequestId: 'req-1',
    qrPayload: null,
    deeplink: null,
    payUrl: null,
    expiresAt: WINDOW_END,
    ...overrides,
  };
}

interface AttachPayload {
  payUrl: string;
  qrPayload: string | null;
  deeplink: string | null;
  expiresAt: Date;
}

interface HarnessOptions {
  booking?: ReturnType<typeof bookingRow>;
  payable?: ReturnType<typeof bookingRow> | null;
  liveIntent?: ReturnType<typeof paymentRow> | null;
  latestPayment?: ReturnType<typeof paymentRow> | null;
  /** Rows returned by successive calls to `findLiveBookingIntent`. */
  liveIntentQueue?: Array<ReturnType<typeof paymentRow> | null>;
  attachCount?: number;
  registryThrows?: boolean;
}

function harness(options: HarnessOptions = {}) {
  jest.useFakeTimers().setSystemTime(NOW);

  const queue = [...(options.liveIntentQueue ?? [])];
  const billing = {
    findBookingForOwner: jest.fn<
      Promise<ReturnType<typeof bookingRow>>,
      [string, string]
    >(() => Promise.resolve(options.booking ?? bookingRow())),
    findPayableBooking: jest.fn<
      Promise<ReturnType<typeof bookingRow> | null>,
      [string, string, Date]
    >(() =>
      Promise.resolve(
        options.payable === undefined ? bookingRow() : options.payable,
      ),
    ),
    findLiveBookingIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date, string?]
    >(() =>
      Promise.resolve(
        queue.length > 0 ? queue.shift()! : (options.liveIntent ?? null),
      ),
    ),
    findLatestBookingPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(options.latestPayment ?? paymentRow())),
    expirePendingPaymentsForBooking: jest.fn<
      Promise<{ count: number }>,
      [string, unknown]
    >(() => Promise.resolve({ count: 1 })),
    createPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow>>,
      [Record<string, unknown>, unknown]
    >(() => Promise.resolve(paymentRow())),
    attachGatewayIntent: jest.fn<
      Promise<{ count: number }>,
      [string, AttachPayload]
    >(() => Promise.resolve({ count: options.attachCount ?? 1 })),
    expirePaymentIfPending: jest.fn<Promise<{ count: number }>, [string]>(() =>
      Promise.resolve({ count: 1 }),
    ),
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
  };

  const gatewayCreate = jest.fn<
    Promise<GatewayPayment>,
    [CreateGatewayPaymentInput]
  >((input) =>
    Promise.resolve({
      kind: 'qr',
      qrPayload: `SIMULATED|${input.orderId}|${input.amount}|sig`,
      deeplink: null,
      payUrl: `http://localhost:3000/booking/payment/${input.orderId}`,
      expiresAt: input.expiresAt,
    }),
  );

  const registry = {
    forMethod: options.registryThrows
      ? jest.fn(() => {
          throw new GatewayNotConfiguredError('momo');
        })
      : jest.fn().mockReturnValue({
          provider: 'simulated',
          createPayment: gatewayCreate,
        }),
  };

  const service = new PaymentIntentService(
    billing as never,
    registry as never,
    { get: (): undefined => undefined } as never,
  );
  jest
    .spyOn(
      (service as unknown as { logger: { error: () => void } }).logger,
      'error',
    )
    .mockImplementation(() => undefined);

  return { service, billing, gatewayCreate, registry };
}

const create = (service: PaymentIntentService) =>
  service.createIntent('u-1', 'b-1', 'momo');

// Pin the clock before the test body runs: fixtures such as `showtime(-1)` are
// evaluated while building the harness arguments, and the real clock would make
// "already started" depend on the time of day.
beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('PaymentIntentService.createIntent', () => {
  it('opens one attempt outside the transaction and returns a QR intent', async () => {
    const h = harness();

    const intent = await create(h.service);

    expect(intent.kind).toBe('qr');
    expect(intent.qrPayload).toContain('|');
    expect(intent.payUrl).toContain('/booking/payment/');
    expect(intent.transactionRef).toMatch(/^PS-/);
    expect(intent.expiresAt).toBe(WINDOW_END.toISOString());
    expect(h.billing.expirePendingPaymentsForBooking).toHaveBeenCalled();

    const [, attached] = h.billing.attachGatewayIntent.mock.calls[0];
    expect(attached.payUrl).toContain('/booking/payment/');
    expect(attached.qrPayload).toContain('|');

    // The provider round trip is never inside the row-locking transaction.
    const [gatewayInput] = h.gatewayCreate.mock.calls[0];
    expect(gatewayInput.orderId).toMatch(/^PS-/);
    expect(gatewayInput.requestId).toBe('req-1');
    expect(gatewayInput.amount).toBe(100000);
    expect(gatewayInput.ipnUrl).toContain('/payments/ipn/simulated');
  });

  it('replays a live intent instead of opening a second charge', async () => {
    const h = harness({ liveIntent: paymentRow({ qrPayload: 'LIVE|QR' }) });

    const intent = await create(h.service);

    expect(intent.qrPayload).toBe('LIVE|QR');
    expect(h.billing.createPayment).not.toHaveBeenCalled();
    expect(h.gatewayCreate).not.toHaveBeenCalled();
  });

  it('replays the winner when a concurrent create owns the live slot', async () => {
    const h = harness({
      liveIntentQueue: [null, paymentRow({ id: 'p-winner', qrPayload: 'W|1' })],
    });
    h.billing.createPayment.mockImplementation(() =>
      Promise.reject(
        Object.assign(new Error('unique violation'), { code: 'P2002' }),
      ),
    );

    const intent = await create(h.service);

    expect(intent.paymentId).toBe('p-winner');
    expect(intent.qrPayload).toBe('W|1');
    expect(h.gatewayCreate).not.toHaveBeenCalled();
  });

  it('closes the attempt and reports the provider unavailable when create fails', async () => {
    const h = harness();
    h.gatewayCreate.mockImplementation(() =>
      Promise.reject(new Error('connection reset')),
    );

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppException>
    >({
      status: HttpStatus.BAD_GATEWAY,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
    expect(h.billing.expirePaymentIfPending).toHaveBeenCalledWith('p-1');
  });

  it('falls back to the current payment when the attempt settled mid-flight', async () => {
    const h = harness({
      attachCount: 0,
      latestPayment: paymentRow({ id: 'p-settled', status: 'success' }),
    });

    const intent = await create(h.service);

    expect(intent.paymentId).toBe('p-settled');
    expect(intent.status).toBe('success');
  });

  it('replays the settled payment for a paid booking', async () => {
    const h = harness({
      booking: bookingRow({ status: 'paid' }),
      latestPayment: paymentRow({ id: 'p-paid', status: 'success' }),
    });

    const intent = await create(h.service);

    expect(intent.paymentId).toBe('p-paid');
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('refuses once the payment window closed (decided in SQL)', async () => {
    const h = harness({ payable: null });

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppException>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.BOOKING_EXPIRED,
    });
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('refuses once the showtime started', async () => {
    const h = harness({ booking: bookingRow({ showtime: showtime(-1) }) });

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppException>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });
  });

  it('returns 404 for a foreign booking', async () => {
    const h = harness();
    h.billing.findBookingForOwner.mockImplementation(() =>
      Promise.resolve(null as never),
    );

    await expect(create(h.service)).rejects.toMatchObject({ status: 404 });
  });

  it('reports an unconfigured method instead of throwing a bare 500', async () => {
    const h = harness({ registryThrows: true });

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppException>
    >({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
  });
});

describe('PaymentIntentService.getIntent', () => {
  it('prefers the live intent', async () => {
    const h = harness({ liveIntent: paymentRow({ id: 'p-live' }) });

    const intent = await h.service.getIntent('u-1', 'b-1');

    expect(intent.paymentId).toBe('p-live');
    expect(h.billing.findLatestBookingPayment).not.toHaveBeenCalled();
  });

  it('falls back to the newest attempt so the page survives a reload', async () => {
    const h = harness({
      latestPayment: paymentRow({ id: 'p-old', payUrl: 'https://pay/1' }),
    });

    const intent = await h.service.getIntent('u-1', 'b-1');

    expect(intent.paymentId).toBe('p-old');
    expect(intent.kind).toBe('redirect');
  });
});
