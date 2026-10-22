import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type {
  BookingStatus,
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from 'src/generated/prisma/client';
import { PaymentsRepository } from '../payments.repository';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import {
  GatewayNotConfiguredError,
  GatewaySignatureError,
} from '../gateways/gateway.errors';
import type {
  GatewayIpn,
  GatewayStatus,
  PaymentGateway,
} from '../gateways/payment-gateway.port';
import {
  SimulatedGateway,
  type SimulatedOutcome,
} from '../gateways/simulated.gateway';
import { TicketsService } from '../../tickets/services/tickets.service';
import { NotificationsService } from '../../notifications/notifications.service';

/** The attempt plus the two booking fields settling needs (owner, status). */
type PaymentWithBooking = Prisma.PaymentGetPayload<{
  include: { booking: { select: { id: true; userId: true; status: true } } };
}>;

/** What a confirmed charge needs, whatever told us about it (IPN or a poll). */
interface CaptureInput {
  providerTransactionId: string;
  amount: number;
  paidAt: Date | null;
  raw: Record<string, unknown>;
}

interface DeclineInput {
  providerTransactionId: string;
  reason: PaymentFailReason;
  raw: Record<string, unknown>;
}

/**
 * What *this call* did to the charge — the attempt's own state travels in
 * `PaymentIntent.status`, so this stays an action log, not a second status.
 */
export type PaymentSettlement =
  'settled' | 'declined' | 'late_success' | 'duplicate_charge' | 'no_change';

export interface PaymentOutcome {
  settlement: PaymentSettlement;
  paymentId: string;
  refundId: string | null;
  ticketId: string | null;
  bookingStatus: BookingStatus;
}

/**
 * The money side of a payment, entered from two doors: the provider webhook
 * and a reconciliation poll. Both land on the same capture → settle → ticket
 * transaction, so a demo payment and a real one take the exact same path.
 */
@Injectable()
export class PaymentIpnService {
  private readonly logger = new Logger(PaymentIpnService.name);

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
    private readonly simulatedGateway: SimulatedGateway,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Provider entry point. Nothing is written before the signature is checked,
   * and the order id (ours, echoed back) is the only key we trust.
   */
  async handleIpn(
    providerId: string,
    payload: unknown,
  ): Promise<PaymentOutcome> {
    const gateway = this.resolveProvider(providerId);
    const ipn = this.verify(gateway, payload);

    const payment = await this.paymentsRepository.findPaymentByTransactionRef(
      ipn.orderId,
    );
    if (!payment) {
      this.logger.warn(
        `webhook for an unknown order: provider=${providerId} order=${ipn.orderId}`,
      );
      throw new NotFoundException('Unknown payment order');
    }

    this.assertAmount(payment.amount, ipn.amount, ipn.orderId);

    // Intermediate state (authorised, waiting for the user) or a code this
    // adapter does not know: ack and write nothing. Marking it failed could
    // record a decline for money the provider has already taken.
    if (ipn.outcome === 'pending') {
      this.logger.log(
        `webhook acknowledged without a decision: provider=${providerId} order=${ipn.orderId}`,
      );
      return this.currentOutcome(payment);
    }

    return ipn.outcome === 'success'
      ? this.captureCharge(payment, {
          providerTransactionId: ipn.providerTransactionId,
          amount: ipn.amount,
          paidAt: ipn.occurredAt,
          raw: ipn.raw,
        })
      : this.declineCharge(payment, {
          providerTransactionId: ipn.providerTransactionId,
          reason: ipn.failReason ?? 'gateway_error',
          raw: ipn.raw,
        });
  }

  /**
   * Demo-only: the app plays the provider. It mints a *signed* payload and
   * feeds it through the handler above, so the demo exercises the production
   * webhook path instead of a shortcut beside it.
   */
  async simulate(
    userId: string,
    bookingId: string,
    outcome: SimulatedOutcome,
  ): Promise<PaymentOutcome> {
    if (!this.gatewayRegistry.isSimulated) {
      throw new AppException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Payment simulation is only available in demo mode',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const booking = await this.paymentsRepository.findBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    const live = await this.paymentsRepository.findLiveBookingIntent(
      bookingId,
      new Date(),
    );
    // A settled or closed attempt has nothing to simulate: the user has to
    // open a fresh intent (or the page has to show the real outcome).
    if (!live?.transactionRef) {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'No open payment intent to settle',
        status: HttpStatus.CONFLICT,
      });
    }

    const payload = this.simulatedGateway.buildIpnPayload({
      orderId: live.transactionRef,
      requestId: live.providerRequestId ?? crypto.randomUUID(),
      amount: Math.round(Number(live.amount)),
      outcome,
      orderInfo: `PrimeSeat booking ${live.transactionRef}`,
    });

    return this.handleIpn(this.simulatedGateway.provider, payload);
  }

  /**
   * Reconciliation for a client that never saw the webhook (lost callback,
   * restart, provider retry storm). The provider API answer is trusted the
   * same way a signed body is, because the call is authenticated outbound.
   */
  async sync(userId: string, bookingId: string): Promise<PaymentOutcome> {
    const booking = await this.paymentsRepository.findBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    const latest =
      await this.paymentsRepository.findLatestBookingPayment(bookingId);
    if (!latest) throw new NotFoundException('No payment attempt found');

    const orderId = latest.transactionRef;
    const canStillMove =
      orderId !== null &&
      latest.ipnReceivedAt === null &&
      (latest.status === 'pending' || latest.status === 'expired');
    if (!canStillMove || !orderId) return this.currentOutcome(latest);

    const gateway = this.gatewayRegistry.find(latest.method);
    if (!gateway) return this.currentOutcome(latest);

    const status = await gateway.queryStatus(orderId);
    // The demo provider has no hosted state: it only moves on an IPN.
    if (!status) return this.currentOutcome(latest);

    if (status.amount !== null) {
      this.assertAmount(latest.amount, status.amount, orderId);
    }

    const payment =
      await this.paymentsRepository.findPaymentByTransactionRef(orderId);
    if (!payment) return this.currentOutcome(latest);

    return this.applyStatus(payment, status);
  }

  private applyStatus(
    payment: PaymentWithBooking,
    status: GatewayStatus,
  ): Promise<PaymentOutcome> {
    return status.succeeded
      ? this.captureCharge(payment, {
          providerTransactionId:
            status.providerTransactionId ?? `POLL-${payment.id}`,
          amount: status.amount ?? Math.round(Number(payment.amount)),
          paidAt: null,
          raw: { source: 'queryStatus', ...status },
        })
      : this.declineCharge(payment, {
          providerTransactionId: status.providerTransactionId ?? payment.id,
          reason: status.failReason ?? 'gateway_error',
          raw: { source: 'queryStatus', ...status },
        });
  }

  /**
   * Money in. Capture and settle share one transaction: a `success` attempt is
   * never left without a decision, so no later reader has to guess whether the
   * charge paid for the booking or has to be refunded.
   */
  private async captureCharge(
    payment: PaymentWithBooking,
    input: CaptureInput,
  ): Promise<PaymentOutcome> {
    const now = new Date();

    const result = await this.paymentsRepository.withTransaction(async (tx) => {
      const captured = await this.paymentsRepository.capturePayment(
        payment.id,
        {
          status: 'success',
          reason: null,
          providerTransactionId: input.providerTransactionId,
          paidAt: input.paidAt ?? now,
          ipnReceivedAt: now,
          rawIpn: input.raw as Prisma.InputJsonValue,
        },
        tx,
      );
      // Another delivery of the same webhook already decided this attempt:
      // ack it, never settle twice.
      if (captured.count === 0) {
        return {
          settlement: 'no_change' as const,
          refundId: null,
          ticketId: null,
        };
      }

      const settled = await this.paymentsRepository.settlePendingBooking(
        payment.bookingId,
        now,
        tx,
      );
      if (settled.count === 1) {
        const ticket = await this.ticketsService.issueTicketForPaidBooking(
          payment.bookingId,
          payment.booking.userId,
          tx,
        );
        return {
          settlement: 'settled' as const,
          refundId: null,
          ticketId: ticket.id,
        };
      }

      // The money arrived but the order can no longer be honoured: a twin
      // attempt paid it first, or the payment window closed meanwhile. Refund
      // in the same transaction that captured the charge — the row is the
      // outbox the refund worker drains.
      const booking = await this.paymentsRepository.findBookingStatus(
        payment.bookingId,
        tx,
      );
      const duplicate = booking?.status === 'paid';
      const refund = await this.paymentsRepository.createRefund(
        {
          paymentId: payment.id,
          amount: Number(payment.amount),
          status: 'pending',
          reason: duplicate ? 'duplicate_payment' : 'payment_after_expiry',
        },
        tx,
      );

      return {
        settlement: duplicate
          ? ('duplicate_charge' as const)
          : ('late_success' as const),
        refundId: refund.id,
        ticketId: null,
      };
    });

    if (result.settlement === 'settled' && result.ticketId) {
      this.logger.log(
        `payment settled: payment=${payment.id} booking=${payment.bookingId} amount=${input.amount} ref=${payment.transactionRef ?? '-'}`,
      );
      // After commit, fire-and-forget: a notification must never undo a settle.
      void this.notificationsService.notifyPaymentSuccess({
        userId: payment.booking.userId,
        ticketId: result.ticketId,
      });
    } else if (
      result.settlement === 'late_success' ||
      result.settlement === 'duplicate_charge'
    ) {
      this.logger.warn(
        `payment captured after the order closed: payment=${payment.id} booking=${payment.bookingId} reason=${result.settlement} refund=${result.refundId ?? '-'}`,
      );
    }

    return {
      settlement: result.settlement,
      paymentId: payment.id,
      refundId: result.refundId,
      ticketId: result.ticketId,
      bookingStatus: await this.readBookingStatus(payment),
    };
  }

  /** Money refused. Only a still-live attempt is allowed to turn `failed`. */
  private async declineCharge(
    payment: PaymentWithBooking,
    input: DeclineInput,
  ): Promise<PaymentOutcome> {
    const claimed = await this.paymentsRepository.claimPendingPayment(
      payment.id,
      {
        status: 'failed',
        reason: input.reason,
        providerTransactionId: input.providerTransactionId,
        ipnReceivedAt: new Date(),
        rawIpn: input.raw as Prisma.InputJsonValue,
      },
    );

    // Closed meanwhile (swept, or a twin attempt won): the decline is late and
    // changes nothing — the attempt keeps the outcome that was recorded.
    if (claimed.count === 0) {
      return {
        settlement: 'no_change',
        paymentId: payment.id,
        refundId: null,
        ticketId: null,
        bookingStatus: await this.readBookingStatus(payment),
      };
    }

    this.logger.warn(
      `payment declined: payment=${payment.id} booking=${payment.bookingId} reason=${input.reason}`,
    );

    return {
      settlement: 'declined',
      paymentId: payment.id,
      refundId: null,
      ticketId: null,
      bookingStatus: await this.readBookingStatus(payment),
    };
  }

  /** Read-only answer for a reconcile that has nothing to apply. */
  private async currentOutcome(payment: {
    id: string;
    bookingId: string;
    status: PaymentStatus;
    method: PaymentMethod;
  }): Promise<PaymentOutcome> {
    const [booking, ticket] = await Promise.all([
      this.paymentsRepository.findBookingStatus(payment.bookingId),
      this.paymentsRepository.findTicketByBookingId(payment.bookingId),
    ]);

    return {
      settlement: 'no_change',
      paymentId: payment.id,
      refundId: null,
      ticketId: ticket?.id ?? null,
      bookingStatus: booking?.status ?? 'expired',
    };
  }

  private async readBookingStatus(
    payment: PaymentWithBooking,
  ): Promise<BookingStatus> {
    const booking = await this.paymentsRepository.findBookingStatus(
      payment.bookingId,
    );
    return booking?.status ?? payment.booking.status;
  }

  private resolveProvider(providerId: string): PaymentGateway {
    try {
      return this.gatewayRegistry.forProvider(providerId);
    } catch (error) {
      if (error instanceof GatewayNotConfiguredError) {
        this.logger.warn(`webhook from an unknown provider: ${providerId}`);
        throw new NotFoundException('Unknown payment provider');
      }
      throw error;
    }
  }

  private verify(gateway: PaymentGateway, payload: unknown): GatewayIpn {
    try {
      return gateway.verifyIpn(payload);
    } catch (error) {
      if (error instanceof GatewaySignatureError) {
        this.logger.warn(
          `rejected webhook: provider=${gateway.provider} reason=${error.message}`,
        );
        throw new AppException({
          code: ERROR_CODES.INVALID_SIGNATURE,
          message: 'Payment webhook signature is invalid',
          status: HttpStatus.BAD_REQUEST,
        });
      }
      throw error;
    }
  }

  /** A signed payload for the wrong amount is a bug or an attack — never settle. */
  private assertAmount(expected: unknown, received: number, orderId: string) {
    if (Math.round(Number(expected)) === received) return;

    this.logger.error(
      `amount mismatch: order=${orderId} expected=${String(expected)} reported=${received}`,
    );
    throw new AppException({
      code: ERROR_CODES.PAYMENT_AMOUNT_MISMATCH,
      message: 'Payment amount does not match the order',
      status: HttpStatus.BAD_REQUEST,
    });
  }
}
