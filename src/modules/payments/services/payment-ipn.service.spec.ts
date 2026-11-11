import { HttpStatus } from '@nestjs/common';
import type { AppExceptionInit } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { PaymentIpnService } from './payment-ipn.service';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import { SimulatedGateway } from '../gateways/simulated.gateway';
import type { GatewayStatus } from '../interfaces/gateway-status.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { GatewayIpnOutcome } from '../types/gateway-ipn-outcome.type';
import type { SimulatedOutcome } from '../types/simulated-outcome.type';
import type { DeliveredNotice } from '../../notifications/interfaces/delivered-notice.interface';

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
    /** Set only on a transfer charge (`kind = 'transfer'`). */
    transferId: null as string | null,
    kind: 'booking',
    method: 'momo',
    amount: 125000,
    status: 'pending',
    reason: null,
    transactionRef: ORDER_ID,
    providerRequestId: 'req-1',
    ipnReceivedAt: null,
    booking: { id: 'b-1', userId: 'u-1', status: 'pending' },
    transfer: null as ReturnType<typeof transferRow> | null,
    ...overrides,
  };
}

/** A notice row the notification service claims to have written in the tx. */
function noticeFor(userId: string): DeliveredNotice {
  return {
    userId,
    payload: { id: `n-${userId}` } as DeliveredNotice['payload'],
  };
}

/** The deal a `kind = 'transfer'` charge settles. */
function transferRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tr-1',
    ticketId: 't-1',
    senderId: 'u-1',
    recipientId: 'u-2',
    status: 'awaiting_payment',
    ...overrides,
  };
}

/** A pending charge for an accepted transfer â€” the recipient's checkout. */
function transferPaymentRow(overrides: Record<string, unknown> = {}) {
  return paymentRow({
    kind: 'transfer',
    transferId: 'tr-1',
    transfer: transferRow(),
    ...overrides,
  });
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
  /** The transfer claim (`awaiting_payment` â†’ `accepted`) result. */
  transferClaimCount?: number;
  /** `null` = the ticket could no longer change hands (defensive unwind). */
  handedOverQr?: string | null;
  /** What the transfer looks like when re-read after losing the claim. */
  currentTransferStatus?: string;
  transfer?: { id: string; ticketId: string } | null;
  latestTransferPayment?: ReturnType<typeof paymentRow> | null;
  liveTransferIntent?: ReturnType<typeof paymentRow> | null;
  originalBookingPayment?: { id: string } | null;
}

function harness(options: HarnessOptions = {}) {
  const simulated = simulatedGateway();
  const payment =
    options.payment === undefined ? paymentRow() : options.payment;

  const billing = {
    getPaymentByTransactionRef: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(payment)),
    capturePayment: jest.fn<
      Promise<{ count: number }>,
      [string, unknown, unknown]
    >(() => Promise.resolve({ count: options.capturedCount ?? 1 })),
    claimPendingPayment: jest.fn<
      Promise<{ count: number }>,
      [string, unknown, unknown]
    >(() => Promise.resolve({ count: options.claimedCount ?? 1 })),
    settlePendingBooking: jest.fn<
      Promise<{ count: number }>,
      [string, Date, unknown]
    >(() => Promise.resolve({ count: options.settledCount ?? 1 })),
    getBookingStatus: jest.fn<
      Promise<{ status: string } | null>,
      [string, unknown?]
    >(() => Promise.resolve({ status: options.bookingStatus ?? 'paid' })),
    getTicketByBookingId: jest.fn<Promise<{ id: string } | null>, [string]>(
      () => Promise.resolve({ id: 't-1' }),
    ),
    createRefund: jest.fn<
      Promise<{ id: string }>,
      [Record<string, unknown>, unknown]
    >(() => Promise.resolve({ id: 'r-1' })),
    getBookingForOwner: jest.fn<
      Promise<{ id: string } | null>,
      [string, string]
    >(() =>
      Promise.resolve(
        options.booking === undefined ? { id: 'b-1' } : options.booking,
      ),
    ),
    getLiveBookingIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date]
    >(() =>
      Promise.resolve(
        options.liveIntent === undefined ? paymentRow() : options.liveIntent,
      ),
    ),
    getLatestBookingPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() => Promise.resolve(payment)),
    getLatestSuccessfulBookingPaymentRow: jest.fn<
      Promise<{ id: string } | null>,
      [string, unknown?]
    >(() =>
      Promise.resolve(
        options.originalBookingPayment === undefined
          ? { id: 'p-original' }
          : options.originalBookingPayment,
      ),
    ),
    // â”€â”€ Transfer charge path â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    getTransferForRecipient: jest.fn<
      Promise<{ id: string } | null>,
      [string, string]
    >(() =>
      Promise.resolve(
        options.transfer === undefined ? { id: 'tr-1' } : options.transfer,
      ),
    ),
    getLiveTransferIntent: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string, Date, unknown?]
    >(() =>
      Promise.resolve(
        options.liveTransferIntent === undefined
          ? transferPaymentRow()
          : options.liveTransferIntent,
      ),
    ),
    getLatestTransferPayment: jest.fn<
      Promise<ReturnType<typeof paymentRow> | null>,
      [string]
    >(() =>
      Promise.resolve(
        options.latestTransferPayment === undefined
          ? transferPaymentRow()
          : options.latestTransferPayment,
      ),
    ),
    claimTransferSettlement: jest.fn<
      Promise<{ count: number }>,
      [string, unknown]
    >(() => Promise.resolve({ count: options.transferClaimCount ?? 1 })),
    expireAcceptedTransfer: jest.fn<
      Promise<{ count: number }>,
      [string, unknown]
    >(() => Promise.resolve({ count: 1 })),
    getTransferStatus: jest.fn<
      Promise<{ status: string } | null>,
      [string, unknown?]
    >(() =>
      Promise.resolve({ status: options.currentTransferStatus ?? 'expired' }),
    ),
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
    getGateway: jest.fn((): PaymentGateway | null => gateway),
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
    moveTicketOwnership: jest.fn<
      Promise<string | null>,
      [string, string, string, unknown]
    >(() =>
      Promise.resolve(
        options.handedOverQr === undefined
          ? 'new-qr-token'
          : options.handedOverQr,
      ),
    ),
  };

  const notifications = {
    notifyPaymentSuccessWithin: jest.fn<
      Promise<DeliveredNotice>,
      [unknown, { userId: string; ticketId: string }]
    >(() => Promise.resolve(noticeFor('u-1'))),
    notifyTransferSettledWithin: jest.fn<
      Promise<DeliveredNotice[]>,
      [unknown, { senderId: string; recipientId: string; ticketId: string }]
    >(() => Promise.resolve([noticeFor('u-1'), noticeFor('u-2')])),
    notifyPaymentFailedWithin: jest.fn<
      Promise<DeliveredNotice>,
      [unknown, { userId: string; bookingId: string }]
    >(() => Promise.resolve(noticeFor('u-1'))),
    publishDelivered: jest.fn<void, [DeliveredNotice[]]>(),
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

/** Signed payload for an arbitrary amount â€” the signature covers it. */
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
    // The receipt is written inside the settle transaction, on its client…
    expect(h.notifications.notifyPaymentSuccessWithin).toHaveBeenCalledWith(
      expect.anything(),
      { userId: 'u-1', ticketId: 't-1' },
    );
    // …and pushed only after that transaction committed.
    expect(h.notifications.publishDelivered).toHaveBeenCalledWith([
      noticeFor('u-1'),
    ]);
  });

  it('acks a replayed webhook without settling twice', async () => {
    const h = harness({ capturedCount: 0 });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('no_change');
    expect(h.billing.settlePendingBooking).not.toHaveBeenCalled();
    expect(h.tickets.issueTicketForPaidBooking).not.toHaveBeenCalled();
    expect(h.notifications.notifyPaymentSuccessWithin).not.toHaveBeenCalled();
    expect(h.notifications.publishDelivered).not.toHaveBeenCalled();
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
    expect(h.notifications.notifyPaymentSuccessWithin).not.toHaveBeenCalled();
    expect(h.notifications.publishDelivered).not.toHaveBeenCalled();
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
    expect(h.notifications.notifyPaymentFailedWithin).toHaveBeenCalledWith(
      expect.anything(),
      {
        userId: 'u-1',
        bookingId: 'b-1',
      },
    );
    expect(h.notifications.publishDelivered).toHaveBeenCalledWith([
      noticeFor('u-1'),
    ]);
  });

  it('notifies the payer of a declined transfer charge, not the order owner', async () => {
    const h = harness({ payment: transferPaymentRow() });

    await h.service.handleIpn(
      'simulated',
      h.simulated.buildIpnPayload({
        orderId: ORDER_ID,
        requestId: 'req-1',
        amount: 125000,
        outcome: 'cancelled',
      }),
    );

    // A transfer charge's `booking_id` is the ticket's ORIGINAL order, so its
    // owner is the sender â€” telling them "your payment failed" would be wrong.
    expect(h.notifications.notifyPaymentFailedWithin).toHaveBeenCalledWith(
      expect.anything(),
      {
        userId: 'u-2',
        bookingId: 'b-1',
      },
    );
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
    // The earlier outcome already notified; a late duplicate must stay silent.
    expect(h.notifications.notifyPaymentFailedWithin).not.toHaveBeenCalled();
    expect(h.notifications.publishDelivered).not.toHaveBeenCalled();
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
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
      status: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.INVALID_SIGNATURE,
    });
    expect(h.billing.getPaymentByTransactionRef).not.toHaveBeenCalled();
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
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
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
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
      status: HttpStatus.FORBIDDEN,
      code: ERROR_CODES.FORBIDDEN,
    });
    expect(h.billing.capturePayment).not.toHaveBeenCalled();
  });

  it('refuses when nothing is open to settle', async () => {
    const h = harness({ liveIntent: null });

    await expect(
      h.service.simulate('u-1', 'b-1', 'success'),
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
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

/**
 * The recipient pays for the whole ticket: capturing the charge has to hand the
 * ticket over and open the sender's refund in the same transaction, because a
 * ticket that moved without a refund (or money taken for a deal that closed) is
 * a money leak, not a UI bug.
 */
describe('PaymentIpnService â€” transfer charges', () => {
  it('hands the ticket over and refunds the sender in one capture transaction', async () => {
    const h = harness({ payment: transferPaymentRow() });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome).toMatchObject({
      settlement: 'transfer_settled',
      paymentId: 'p-1',
      transferId: 'tr-1',
      ticketId: 't-1',
      refundId: 'r-1',
    });
    // The deal is claimed before ownership moves: only a still-payable transfer
    // can be settled, so a twin charge loses here.
    expect(h.billing.claimTransferSettlement).toHaveBeenCalledWith(
      'tr-1',
      expect.anything(),
    );
    expect(h.tickets.moveTicketOwnership).toHaveBeenCalledWith(
      't-1',
      'u-1',
      'u-2',
      expect.anything(),
    );
    // The platform must never hold two payments for one ticket.
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'p-original',
        amount: 125000,
        status: 'pending',
        reason: 'transfer_settlement',
      }),
      expect.anything(),
    );
    // A transfer charge never touches the booking's own settle path.
    expect(h.billing.settlePendingBooking).not.toHaveBeenCalled();
    expect(h.tickets.issueTicketForPaidBooking).not.toHaveBeenCalled();
    expect(h.notifications.notifyTransferSettledWithin).toHaveBeenCalledWith(
      expect.anything(),
      {
        senderId: 'u-1',
        recipientId: 'u-2',
        ticketId: 't-1',
      },
    );
    // Both sides of the deal are told, and only after the commit.
    expect(h.notifications.publishDelivered).toHaveBeenCalledWith([
      noticeFor('u-1'),
      noticeFor('u-2'),
    ]);
    expect(h.notifications.notifyPaymentSuccessWithin).not.toHaveBeenCalled();
  });

  it('refunds the recipient when the ticket can no longer change hands', async () => {
    // Defensive: the deal was claimable but the ticket died in between (a
    // concurrent cancel). Nobody may keep a ticket it did not get.
    const h = harness({
      payment: transferPaymentRow(),
      handedOverQr: null,
    });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome).toMatchObject({
      settlement: 'transfer_expired',
      transferId: 'tr-1',
      ticketId: null,
      refundId: 'r-1',
    });
    expect(h.billing.expireAcceptedTransfer).toHaveBeenCalledWith(
      'tr-1',
      expect.anything(),
    );
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'p-1',
        reason: 'payment_after_expiry',
      }),
      expect.anything(),
    );
    expect(h.notifications.notifyTransferSettledWithin).not.toHaveBeenCalled();
  });

  it('refunds a twin charge when another attempt already settled the deal', async () => {
    const h = harness({
      payment: transferPaymentRow(),
      transferClaimCount: 0,
      currentTransferStatus: 'accepted',
    });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('duplicate_charge');
    expect(outcome.refundId).toBe('r-1');
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'p-1',
        reason: 'duplicate_payment',
      }),
      expect.anything(),
    );
    expect(h.tickets.moveTicketOwnership).not.toHaveBeenCalled();
    // The refund goes to the original order exactly once â€” the winner's.
    expect(
      h.billing.getLatestSuccessfulBookingPaymentRow,
    ).not.toHaveBeenCalled();
  });

  it('refunds money that arrived for a deal already closed', async () => {
    // The recipient paid after the 15-minute window lapsed: the transfer is
    // terminal, so the money comes straight back.
    const h = harness({
      payment: transferPaymentRow({ status: 'expired' }),
      transferClaimCount: 0,
      currentTransferStatus: 'expired',
    });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('transfer_expired');
    expect(h.billing.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'p-1',
        reason: 'payment_after_expiry',
      }),
      expect.anything(),
    );
    expect(h.tickets.moveTicketOwnership).not.toHaveBeenCalled();
  });

  it('settles the booking half and the transfer half independently', async () => {
    // The transfer charge hangs off the ticket's original booking, so a
    // `kind = 'booking'` capture on the same booking must still mint a ticket.
    const h = harness({ payment: paymentRow() });

    const outcome = await h.service.handleIpn('simulated', successPayload());

    expect(outcome.settlement).toBe('settled');
    expect(outcome.transferId).toBeNull();
    expect(h.billing.claimTransferSettlement).not.toHaveBeenCalled();
    expect(
      h.billing.getLatestSuccessfulBookingPaymentRow,
    ).not.toHaveBeenCalled();
  });

  it('simulates a transfer charge through the real webhook path', async () => {
    const h = harness({ payment: transferPaymentRow() });

    const outcome = await h.service.simulateTransfer('u-2', 'tr-1', 'success');

    expect(outcome.settlement).toBe('transfer_settled');
    expect(h.billing.getTransferForRecipient).toHaveBeenCalledWith(
      'tr-1',
      'u-2',
    );
    expect(h.registry.forProvider).toHaveBeenCalledWith('simulated');
  });

  it('refuses to simulate a transfer outside demo mode', async () => {
    const h = harness({ isSimulated: false });

    await expect(
      h.service.simulateTransfer('u-2', 'tr-1', 'success'),
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
      status: HttpStatus.FORBIDDEN,
      code: ERROR_CODES.FORBIDDEN,
    });
  });

  it('answers 404 for a transfer the viewer is not the recipient of', async () => {
    const h = harness({ transfer: null });

    await expect(
      h.service.simulateTransfer('u-9', 'tr-1', 'success'),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('reconciles a transfer charge from the provider API', async () => {
    const h = harness({
      payment: transferPaymentRow(),
      providerStatus: {
        orderId: ORDER_ID,
        providerTransactionId: 'TX-1',
        amount: 125000,
        succeeded: true,
        failReason: null,
      },
    });

    const outcome = await h.service.syncTransfer('u-2', 'tr-1');

    expect(outcome.settlement).toBe('transfer_settled');
    expect(h.queryStatus).toHaveBeenCalledWith(ORDER_ID);
  });
});
