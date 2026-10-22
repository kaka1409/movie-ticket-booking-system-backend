import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { PaymentIpnService } from './payment-ipn.service';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import { SimulatedGateway } from '../gateways/simulated.gateway';
import type { GatewayStatus } from '../interfaces/gateway-status.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { GatewayIpnOutcome } from '../types/gateway-ipn-outcome.type';
import type { SimulatedOutcome } from '../types/simulated-outcome.type';

// ESM-only modules cannot load under jest; collaborators are injected fakes.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
// Imported for DI only; the real classes pull ESM-only modules (`@nestjs/schedule`).
jest.mock('../../tickets/services/tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
jest.mock('../../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

const SECRET = 'test-simulated-secret';
const ORDER_ID = 'PS-ABCD1234';

function simulatedGateway(): SimulatedGateway {
  return new SimulatedGateway({ get: () => SECRET } as never);
}

function paymentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    bookingId: 'b-1',
    method: 'momo',
    amount: 125000,
    status: 'pending',
    reason: null,
    transactionRef: ORDER_ID,
    providerRequestId: 'req-1',
    ipnReceivedAt: null,
    booking: { id: 'b-1', userId: 'u-1', status: 'pending' },
    ...overrides,
  };
}

interface HarnessOptions {
  payment?: ReturnType<typeof paymentRow> | null;
  capturedCount?: number;
  claimedCount?: number;
  settledCount?: number;
  /** What the post-settle read of the booking answers. */
  bookingStatus?: string;
  booking?: { id: string } | null;
  liveIntent?: ReturnType<typeof paymentRow> | null;
  isSimulated?: boolean;
  providerStatus?: GatewayStatus | null;
  /** Force what the webhook says, independent of the simulated signer. */
  ipnOutcome?: GatewayIpnOutcome;
}

function harness(options: HarnessOptions = {}) {
  const simulated = simulatedGateway();
  const payment =
    options.payment === undefined ? paymentRow() : options.payment;

  const billing = {
    findPaymentByTransactionRef: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(payment)),
    capturePayment: jest.fn<
      Promise<{ count: number }>,
      [string, unknown, unknown]
    >(() => Promise.resolve({ count: options.capturedCount ?? 1 })),
    claimPendingPayment: jest.fn<Promise<{ count: number }>, [string, unknown]>(
      () => Promise.resolve({ count: options.claimedCount ?? 1 }),
    ),
    settlePendingBooking: jest.fn<
      Promise<{ count: number }>,
      [string, Date, unknown]
    >(() => Promise.resolve({ count: options.settledCount ?? 1 })),
    findBookingStatus: jest.fn<
      Promise<{ status: string } | null>,
      [string, unknown?]
    >(() => Promise.resolve({ status: options.bookingStatus ?? 'paid' })),
    findTicketByBookingId: jest.fn<Promise<{ id: string } | null>, [string]>(
      () => Promise.resolve({ id: 't-1' }),
    ),
    createRefund: jest.fn<
      Promise<{ id: string }>,
      [Record<string, unknown>, unknown]
    >(() => Promise.resolve({ id: 'r-1' })),
    findBookingForOwner: jest.fn<
      Promise<{ id: string } | null>,
      [string, string]
    >(() =>
      Promise.resolve(
        options.booking === undefined ? { id: 'b-1' } : options.booking,
      ),
    ),
    findLiveBookingIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date]
    >(() =>
      Promise.resolve(
        options.liveIntent === undefined ? paymentRow() : options.liveIntent,
      ),
    ),
    findLatestBookingPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(payment)),
    withTransaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
  };

  const queryStatus = jest.fn<Promise<GatewayStatus | null>, [string]>(() =>
    Promise.resolve(options.providerStatus ?? null),
  );

  const gateway: PaymentGateway = {
    provider: 'simulated',
    createPayment: (input) => simulated.createPayment(input),
    verifyIpn: (payload) =>
      options.ipnOutcome === undefined
        ? simulated.verifyIpn(payload)
        : {
            orderId: ORDER_ID,
            providerTransactionId: 'TX-PENDING',
            amount: 125000,
            outcome: options.ipnOutcome,
            failReason: null,
            occurredAt: null,
            raw: { source: 'test' },
          },
    refund: (input) => simulated.refund(input),
    queryStatus,
  };

  const registry = {
    isSimulated: options.isSimulated ?? true,
    find: jest.fn((): PaymentGateway | null => gateway),
    forProvider: jest.fn((providerId: string): PaymentGateway => {
      if (providerId !== simulated.provider) {
        throw new GatewayNotConfiguredError(providerId);
      }
      return gateway;
    }),
  };

  const tickets = {
    issueTicketForPaidBooking: jest.fn<
      Promise<{ id: string }>,
      [string, string, unknown]
    >(() => Promise.resolve({ id: 't-1' })),
  };

  const notifications = {
    notifyPaymentSuccess: jest.fn<
      Promise<void>,
      [{ userId: string; ticketId: string }]
    >(() => Promise.resolve()),
  };

  const service = new PaymentIpnService(
    billing as never,
    registry as never,
    simulated,
    tickets as never,
    notifications as never,
  );
  jest
    .spyOn(
      (service as unknown as { logger: { log: () => void } }).logger,
      'log',
    )
    .mockImplementation(() => undefined);
  jest
    .spyOn(
      (service as unknown as { logger: { warn: () => void } }).logger,
      'warn',
    )
    .mockImplementation(() => undefined);
  jest
    .spyOn(
      (service as unknown as { logger: { error: () => void } }).logger,
      'error',
    )
    .mockImplementation(() => undefined);

  return {
    service,
    billing,
    registry,
    tickets,
    notifications,
    simulated,
    gateway,
    queryStatus,
  };
}

function successPayload(overrides: Record<string, unknown> = {}) {
  return {
    ...payloadFor('success'),
    ...overrides,
  };
}

/** Signed payload for an arbitrary amount — the signature covers it. */
function payloadFor(outcome: SimulatedOutcome = 'success', amount = 125000) {
  return simulatedGateway().buildIpnPayload({
    orderId: ORDER_ID,
    requestId: 'req-1',
    amount,
    outcome,
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('PaymentIpnService.handleIpn', () => {
  it('settles the booking and mints the ticket from one capture transaction', async () => {
    const h = harness();

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome).toMatchObject({
      settlement: 'settled',
      paymentId: 'p-1',
      ticketId: 't-1',
      refundId: null,
      bookingStatus: 'paid',
    });
    const captureData = h.billing.capturePayment.mock.calls[0][1] as {
      status: string;
      paidAt: Date;
    };
    expect(captureData.status).toBe('success');
    expect(captureData.paidAt).toBeInstanceOf(Date);
    expect(h.billing.settlePendingBooking).toHaveBeenCalledWith(
      'b-1',
      expect.any(Date),
      expect.anything(),
    );
    expect(h.tickets.issueTicketForPaidBooking).toHaveBeenCalledWith(
      'b-1',
      'u-1',
      expect.anything(),
    );
    // Notification is post-commit and never part of the settle path.
    expect(h.notifications.notifyPaymentSuccess).toHaveBeenCalledWith({
      userId: 'u-1',
      ticketId: 't-1',
    });
  });

  it('acks a replayed webhook without settling twice', async () => {
    const h = harness({ capturedCount: 0 });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('no_change');
    expect(h.billing.settlePendingBooking).not.toHaveBeenCalled();
    expect(h.tickets.issueTicketForPaidBooking).not.toHaveBeenCalled();
    expect(h.notifications.notifyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('refunds a twin charge when another attempt already paid the booking', async () => {
    const h = harness({ settledCount: 0, bookingStatus: 'paid' });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('duplicate_charge');
    expect(outcome.refundId).toBe('r-1');
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'p-1',
        amount: 125000,
        status: 'pending',
        reason: 'duplicate_payment',
      }),
      expect.anything(),
    );
    expect(h.tickets.issueTicketForPaidBooking).not.toHaveBeenCalled();
  });

  it('captures a late success and queues the refund instead of losing the money', async () => {
    const h = harness({
      settledCount: 0,
      bookingStatus: 'expired',
      payment: paymentRow({ status: 'expired' }),
    });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('late_success');
    expect(outcome.bookingStatus).toBe('expired');
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'payment_after_expiry',
        amount: 125000,
      }),
      expect.anything(),
    );
    expect(h.notifications.notifyPaymentSuccess).not.toHaveBeenCalled();
  });

  it('records a decline as failed with the provider reason', async () => {
    const h = harness({ bookingStatus: 'pending' });
    const payload = h.simulated.buildIpnPayload({
      orderId: ORDER_ID,
      requestId: 'req-1',
      amount: 125000,
      outcome: 'cancelled',
    });

    const outcome = await h.service.handleIpn('simulated', payload);

    expect(outcome.settlement).toBe('declined');
    expect(h.billing.claimPendingPayment.mock.calls[0][1]).toMatchObject({
      status: 'failed',
      reason: 'user_cancelled',
    });
    expect(h.billing.settlePendingBooking).not.toHaveBeenCalled();
  });

  it('ignores a decline that arrives after the attempt closed', async () => {
    const h = harness({ claimedCount: 0, bookingStatus: 'expired' });

    const outcome = await h.service.handleIpn(
      'simulated',
      h.simulated.buildIpnPayload({
        orderId: ORDER_ID,
        requestId: 'req-1',
        amount: 125000,
        outcome: 'failure',
      }),
    );

    expect(outcome.settlement).toBe('no_change');
  });

  it('acks an authorised-but-not-captured webhook without writing', async () => {
    const h = harness({ ipnOutcome: 'pending' });

    const outcome = await h.service.handleIpn('simulated', { anything: true });

    expect(outcome.settlement).toBe('no_change');
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
    expect(h.billing.claimPendingPayment).not.toHaveBeenCalled();
  });

  it('rejects a tampered payload before reading anything', async () => {
    const h = harness();

    await expect(
      h.service.handleIpn(
        'simulated',
        successPayload({ signature: 'deadbeef' }),
      ),
    ).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.INVALID_SIGNATURE,
    });
    expect(h.billing.findPaymentByTransactionRef).not.toHaveBeenCalled();
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('answers 404 for an order we never issued', async () => {
    const h = harness({ payment: null });

    await expect(
      h.service.handleIpn('simulated', successPayload()),
    ).rejects.toMatchObject({ status: 404 });
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('refuses a signed payload whose amount is not the order amount', async () => {
    const h = harness();

    await expect(
      h.service.handleIpn('simulated', payloadFor('success', 1)),
    ).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.PAYMENT_AMOUNT_MISMATCH,
    });
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('answers 404 for a provider this mode does not run', async () => {
    const h = harness();

    await expect(
      h.service.handleIpn('momo', successPayload()),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('PaymentIpnService.simulate', () => {
  it('mints a signed payload and settles through the real webhook path', async () => {
    const h = harness();

    const outcome = await h.service.simulate('u-1', 'b-1', 'success');

    expect(outcome.settlement).toBe('settled');
    expect(h.registry.forProvider).toHaveBeenCalledWith('simulated');
    expect(h.billing.settlePendingBooking).toHaveBeenCalled();
  });

  it('refuses to simulate outside demo mode', async () => {
    const h = harness({ isSimulated: false });

    await expect(
      h.service.simulate('u-1', 'b-1', 'success'),
    ).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.FORBIDDEN,
      code: ERROR_CODES.FORBIDDEN,
    });
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('refuses when nothing is open to settle', async () => {
    const h = harness({ liveIntent: null });

    await expect(
      h.service.simulate('u-1', 'b-1', 'success'),
    ).rejects.toMatchObject<Partial<AppException>>({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.INVALID_STATE,
    });
  });

  it('answers 404 for a foreign booking', async () => {
    const h = harness({ booking: null });

    await expect(
      h.service.simulate('u-1', 'b-1', 'success'),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('PaymentIpnService.sync', () => {
  it('applies the provider answer when the webhook never arrived', async () => {
    const h = harness({
      providerStatus: {
        orderId: ORDER_ID,
        providerTransactionId: 'TX-1',
        amount: 125000,
        succeeded: true,
        failReason: null,
      },
    });

    const outcome = await h.service.sync('u-1', 'b-1');

    expect(outcome.settlement).toBe('settled');
    expect(h.queryStatus).toHaveBeenCalledWith(ORDER_ID);
  });

  it('changes nothing while the provider has no hosted state', async () => {
    const h = harness({ providerStatus: null });

    const outcome = await h.service.sync('u-1', 'b-1');

    expect(outcome.settlement).toBe('no_change');
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('does not poll an attempt that is already decided', async () => {
    const h = harness({
      payment: paymentRow({ status: 'success', ipnReceivedAt: new Date() }),
    });

    const outcome = await h.service.sync('u-1', 'b-1');

    expect(outcome.settlement).toBe('no_change');
    expect(h.queryStatus).not.toHaveBeenCalled();
  });
});
