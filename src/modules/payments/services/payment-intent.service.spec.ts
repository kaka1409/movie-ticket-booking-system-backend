import { HttpStatus } from '@nestjs/common';
import type { AppExceptionInit } from 'src/common/response/error.response';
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
    transferId: null as string | null,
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

/** Pinned when the recipient accepts: a new attempt can never extend it. */
const TRANSFER_DEADLINE = new Date('2026-10-22T09:15:00.000Z');

function transferRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tr-1',
    status: 'awaiting_payment',
    /** Frozen at creation â€” the whole ticket, seats + snacks. */
    amount: 150000,
    paymentExpiresAt: TRANSFER_DEADLINE as Date | null,
    ticketId: 't-1',
    ticket: { bookingId: 'b-1' },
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
  /** Rows returned by successive calls to `getLiveBookingIntent`. */
  liveIntentQueue?: Array<ReturnType<typeof paymentRow> | null>;
  attachCount?: number;
  registryThrows?: boolean;
  /** The deal as `getTransferForRecipient` returns it. */
  transfer?: ReturnType<typeof transferRow> | null;
  /** The authoritative window read (`awaiting_payment` + deadline in SQL). */
  payableTransfer?: ReturnType<typeof transferRow> | null;
  liveTransferIntent?: ReturnType<typeof paymentRow> | null;
  latestTransferPayment?: ReturnType<typeof paymentRow> | null;
  /** Rows returned by successive calls to `getLiveTransferIntent`. */
  liveTransferIntentQueue?: Array<ReturnType<typeof paymentRow> | null>;
}

function harness(options: HarnessOptions = {}) {
  jest.useFakeTimers().setSystemTime(NOW);

  const queue = [...(options.liveIntentQueue ?? [])];
  const transferQueue = [...(options.liveTransferIntentQueue ?? [])];
  const billing = {
    getBookingForOwner: jest.fn<
      Promise<ReturnType<typeof bookingRow>>,
      [string, string]
    >(() => Promise.resolve(options.booking ?? bookingRow())),
    getPayableBooking: jest.fn<
      Promise<ReturnType<typeof bookingRow> | null>,
      [string, string, Date]
    >(() =>
      Promise.resolve(
        options.payable === undefined ? bookingRow() : options.payable,
      ),
    ),
    getLiveBookingIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date, string?]
    >(() =>
      Promise.resolve(
        queue.length > 0 ? queue.shift()! : (options.liveIntent ?? null),
      ),
    ),
    getLatestBookingPayment: jest.fn<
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
    // â”€â”€ Transfer charges â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    getTransferForRecipient: jest.fn<
      Promise<ReturnType<typeof transferRow> | null>,
      [string, string]
    >(() =>
      Promise.resolve(
        options.transfer === undefined ? transferRow() : options.transfer,
      ),
    ),
    getPayableTransfer: jest.fn<
      Promise<ReturnType<typeof transferRow> | null>,
      [string, string, Date]
    >(() =>
      Promise.resolve(
        options.payableTransfer === undefined
          ? transferRow()
          : options.payableTransfer,
      ),
    ),
    getLiveTransferIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date, string?]
    >(() =>
      Promise.resolve(
        transferQueue.length > 0
          ? transferQueue.shift()!
          : (options.liveTransferIntent ?? null),
      ),
    ),
    getLatestTransferPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(options.latestTransferPayment ?? paymentRow())),
    expirePendingPaymentsForTransfer: jest.fn<
      Promise<{ count: number }>,
      [string, unknown]
    >(() => Promise.resolve({ count: 1 })),
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn({}),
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
      Partial<AppExceptionInit>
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
      Partial<AppExceptionInit>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.BOOKING_EXPIRED,
    });
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('refuses once the showtime started', async () => {
    const h = harness({ booking: bookingRow({ showtime: showtime(-1) }) });

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppExceptionInit>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });
  });

  it('returns 404 for a foreign booking', async () => {
    const h = harness();
    h.billing.getBookingForOwner.mockImplementation(() =>
      Promise.resolve(null as never),
    );

    await expect(create(h.service)).rejects.toMatchObject({ status: 404 });
  });

  it('reports an unconfigured method instead of throwing a bare 500', async () => {
    const h = harness({ registryThrows: true });

    await expect(create(h.service)).rejects.toMatchObject<
      Partial<AppExceptionInit>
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
    expect(h.billing.getLatestBookingPayment).not.toHaveBeenCalled();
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

/**
 * A transfer charge is a booking charge with three differences: the payer is
 * the recipient, the window belongs to the deal (never extended), and the row
 * points at both the deal and the ticket's original booking.
 */
describe('PaymentIntentService.createTransferIntent', () => {
  const createTransfer = (service: PaymentIntentService) =>
    service.createTransferIntent('u-2', 'tr-1', 'momo');

  it('opens the charge for the frozen amount and the frozen window', async () => {
    const h = harness({ liveTransferIntent: null });
    h.billing.createPayment.mockImplementation(() =>
      Promise.resolve(
        paymentRow({
          transferId: 'tr-1',
          amount: 150000,
          expiresAt: TRANSFER_DEADLINE,
        }),
      ),
    );

    const intent = await createTransfer(h.service);

    expect(intent.transferId).toBe('tr-1');
    expect(intent.amount).toBe(150000);
    expect(intent.kind).toBe('qr');
    // The deadline comes from the deal, not from `now + 15 min`: a second
    // attempt (or a page reload) must never buy the recipient more time.
    expect(intent.expiresAt).toBe(TRANSFER_DEADLINE.toISOString());

    expect(h.billing.expirePendingPaymentsForTransfer).toHaveBeenCalledWith(
      'tr-1',
      expect.anything(),
    );
    const [created] = h.billing.createPayment.mock.calls[0];
    expect(created).toMatchObject({
      bookingId: 'b-1',
      transferId: 'tr-1',
      kind: 'transfer',
      amount: 150000,
      status: 'pending',
      expiresAt: TRANSFER_DEADLINE,
    });

    const [gatewayInput] = h.gatewayCreate.mock.calls[0];
    expect(gatewayInput.amount).toBe(150000);
    expect(gatewayInput.expiresAt).toBe(TRANSFER_DEADLINE);
    expect(gatewayInput.ipnUrl).toContain('/payments/ipn/simulated');
  });

  it('replays a live transfer intent instead of opening a second charge', async () => {
    const h = harness({
      liveTransferIntent: paymentRow({
        transferId: 'tr-1',
        qrPayload: 'LIVE|TQR',
      }),
    });

    const intent = await createTransfer(h.service);

    expect(intent.qrPayload).toBe('LIVE|TQR');
    expect(h.billing.createPayment).not.toHaveBeenCalled();
    expect(h.gatewayCreate).not.toHaveBeenCalled();
  });

  it('replays the winner when a concurrent create owns the live slot', async () => {
    const h = harness({
      liveTransferIntentQueue: [
        null,
        paymentRow({ id: 'p-winner', transferId: 'tr-1', qrPayload: 'W|T' }),
      ],
    });
    h.billing.createPayment.mockImplementation(() =>
      Promise.reject(
        Object.assign(new Error('unique violation'), { code: 'P2002' }),
      ),
    );

    const intent = await createTransfer(h.service);

    expect(intent.paymentId).toBe('p-winner');
    expect(intent.qrPayload).toBe('W|T');
    expect(h.gatewayCreate).not.toHaveBeenCalled();
  });

  it('refuses a transfer that is not awaiting payment', async () => {
    const h = harness({ transfer: transferRow({ status: 'pending' }) });

    await expect(createTransfer(h.service)).rejects.toMatchObject<
      Partial<AppExceptionInit>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.TRANSFER_NOT_PENDING,
    });
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('refuses once the payment window closed (decided in SQL)', async () => {
    const h = harness({ payableTransfer: null });

    await expect(createTransfer(h.service)).rejects.toMatchObject<
      Partial<AppExceptionInit>
    >({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('answers 404 for a transfer the viewer is not the recipient of', async () => {
    const h = harness({ transfer: null });

    await expect(createTransfer(h.service)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('replays the settled charge for a transfer that already completed', async () => {
    const h = harness({
      transfer: transferRow({ status: 'accepted', paymentExpiresAt: null }),
      latestTransferPayment: paymentRow({
        id: 'p-done',
        transferId: 'tr-1',
        status: 'success',
      }),
    });

    const intent = await createTransfer(h.service);

    expect(intent.paymentId).toBe('p-done');
    expect(intent.status).toBe('success');
    expect(h.billing.createPayment).not.toHaveBeenCalled();
  });

  it('closes the attempt and reports the provider unavailable when create fails', async () => {
    const h = harness({ liveTransferIntent: null });
    h.gatewayCreate.mockImplementation(() =>
      Promise.reject(new Error('connection reset')),
    );

    await expect(createTransfer(h.service)).rejects.toMatchObject<
      Partial<AppExceptionInit>
    >({
      status: HttpStatus.BAD_GATEWAY,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
    expect(h.billing.expirePaymentIfPending).toHaveBeenCalledWith('p-1');
  });
});

describe('PaymentIntentService.getTransferIntent', () => {
  it('prefers the live attempt', async () => {
    const h = harness({
      liveTransferIntent: paymentRow({ id: 'p-live', transferId: 'tr-1' }),
    });

    const intent = await h.service.getTransferIntent('u-2', 'tr-1');

    expect(intent.paymentId).toBe('p-live');
    expect(h.billing.getLatestTransferPayment).not.toHaveBeenCalled();
  });

  it('falls back to the newest attempt so the page survives a reload', async () => {
    const h = harness({
      latestTransferPayment: paymentRow({
        id: 'p-old',
        transferId: 'tr-1',
        payUrl: 'https://pay/t1',
      }),
    });

    const intent = await h.service.getTransferIntent('u-2', 'tr-1');

    expect(intent.paymentId).toBe('p-old');
    expect(intent.kind).toBe('redirect');
  });
});
