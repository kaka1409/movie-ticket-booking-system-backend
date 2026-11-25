import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import {
  BOOKING_PAYMENT_WINDOW_SECONDS,
  TRANSFER_PAYMENT_WINDOW_SECONDS,
} from 'src/common/constants/booking';
import { isShowtimeInFuture } from 'src/common/utils/showtime-time';
import type { PaymentMethod } from 'src/generated/prisma/client';
import { PaymentsRepository } from '../payments.repository';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { GatewayPayment } from '../types/gateway-payment.type';
import type { PaymentIntent } from '../interfaces/payment-intent.interface';
import type { PaymentIntentSource } from '../interfaces/payment-intent-source.interface';
import { toPaymentIntent } from '../mappers/payment-intent.mapper';

/**
 * What an intent attempt needs after it is written: the wire shape plus the
 * provider request id the gateway call must reuse.
 */
type PaymentAttemptRow = PaymentIntentSource & {
  providerRequestId: string | null;
};

/** Provider-facing strings an attempt cannot derive from the row alone. */
interface GatewayIntentContext {
  description: string;
  redirectUrl: string;
  fallbackWindowSeconds: number;
}

/**
 * Turns a payable thing into a chargeable intent: one provider call, appended
 * as a fresh `Payment` row so every attempt stays auditable. Two callers share
 * this core — a pending booking (`createIntent`) and an accepted ticket
 * transfer (`createTransferIntent`) — because the money must behave
 * identically either way. The QR the client renders comes back from here; the
 * app is the checkout, there is no redirect.
 */
@Injectable()
export class PaymentIntentService {
  private readonly logger = new Logger(PaymentIntentService.name);
  private readonly publicApiBaseUrl: string;
  private readonly feBaseUrl: string;

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
    configService: ConfigService,
  ) {
    this.publicApiBaseUrl =
      configService.get<string>('PUBLIC_API_BASE_URL') ??
      'http://localhost:8080/api/v1';
    this.feBaseUrl =
      configService.get<string>('FE_BASE_URL') ?? 'http://localhost:3000';
  }

  /**
   * Idempotent by design: a live intent for the same method is replayed instead
   * of opening a second charge. A different method (or a closed window) expires
   * the previous attempts first — the partial unique index makes that sequence
   * race-proof, and a lost race replays the winner's intent.
   */
  async createIntent(
    userId: string,
    bookingId: string,
    method: PaymentMethod,
  ): Promise<PaymentIntent> {
    const gateway = this.resolveGateway(method);
    const now = new Date();

    const booking = await this.paymentsRepository.getBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    // Already settled: answer with that payment so a double click is a replay.
    if (booking.status === 'paid') return this.latestIntent(bookingId);
    if (booking.status !== 'pending') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Booking is not payable',
        status: HttpStatus.CONFLICT,
      });
    }
    if (!isShowtimeInFuture(booking.showtime, now)) {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Showtime has already started',
        status: HttpStatus.CONFLICT,
      });
    }

    // Authoritative window check: in SQL, so a sweep that just expired the
    // booking is never ignored.
    const payable = await this.paymentsRepository.getPayableBooking(
      bookingId,
      userId,
      now,
    );
    if (!payable) {
      throw new AppException({
        code: ERROR_CODES.BOOKING_EXPIRED,
        message: 'Payment window has expired',
        status: HttpStatus.CONFLICT,
      });
    }

    const live = await this.paymentsRepository.getLiveBookingIntent(
      bookingId,
      now,
      method,
    );
    if (live) return toPaymentIntent(live);

    let attempt: PaymentAttemptRow;
    try {
      attempt = await this.paymentsRepository.withTransaction(
        async (client) => {
          await this.paymentsRepository.expirePendingPaymentsForBooking(
            bookingId,
            client,
          );
          return this.paymentsRepository.createPayment(
            {
              bookingId,
              method,
              amount: Number(payable.totalPrice),
              status: 'pending',
              kind: 'booking',
              transactionRef: this.generateTransactionRef(),
              providerRequestId: crypto.randomUUID(),
              expiresAt:
                payable.expiresAt ??
                new Date(now.getTime() + BOOKING_PAYMENT_WINDOW_SECONDS * 1000),
            },
            client,
          );
        },
      );
    } catch (error) {
      // The partial unique index refused a second live intent: reuse the one
      // that won instead of surfacing a 409 the user cannot act on.
      if (this.isUniqueConstraintError(error)) {
        const winner = await this.paymentsRepository.getLiveBookingIntent(
          bookingId,
          new Date(),
          method,
        );
        if (winner) return toPaymentIntent(winner);
      }
      throw error;
    }

    const handle = await this.openGatewayIntent(attempt, gateway, {
      description: `PrimeSeat booking ${attempt.transactionRef}`,
      redirectUrl: `${this.feBaseUrl}/booking/payment/${attempt.id}`,
      fallbackWindowSeconds: BOOKING_PAYMENT_WINDOW_SECONDS,
    });
    if (!handle) return this.latestIntent(bookingId);

    return toPaymentIntent({
      ...attempt,
      payUrl: handle.payUrl,
      qrPayload: handle.kind === 'qr' ? handle.qrPayload : null,
      deeplink: handle.kind === 'qr' ? handle.deeplink : null,
      expiresAt: handle.expiresAt,
    });
  }

  /** Read-only view for the QR page: survives a refresh, never mints a charge. */
  async getIntent(userId: string, bookingId: string): Promise<PaymentIntent> {
    const booking = await this.paymentsRepository.getBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    return this.latestIntent(bookingId);
  }

  /**
   * The recipient's charge for an accepted transfer. Same core as a booking
   * intent, three differences: the payer is the recipient (owner-or-404), the
   * window is the transfer's own 15 minutes (never extended by re-opening a
   * charge), and the row is `kind = 'transfer'` pointing at both the deal and
   * the ticket's original booking, so the sender's refund route stays
   * reachable from it.
   */
  async createTransferIntent(
    userId: string,
    transferId: string,
    method: PaymentMethod,
  ): Promise<PaymentIntent> {
    const gateway = this.resolveGateway(method);
    const now = new Date();

    const transfer = await this.paymentsRepository.getTransferForRecipient(
      transferId,
      userId,
    );
    if (!transfer) throw new NotFoundException('Transfer not found');

    // Settled already: replay the charge that bought it (reload / double click).
    if (transfer.status === 'accepted') {
      return this.latestTransferIntent(transferId);
    }
    if (transfer.status !== 'awaiting_payment') {
      throw new AppException({
        code: ERROR_CODES.TRANSFER_NOT_PENDING,
        message: 'Transfer is not awaiting payment',
        status: HttpStatus.CONFLICT,
      });
    }

    // Authoritative window check in SQL: the sweep that expires the transfer is
    // never ignored here.
    const payable = await this.paymentsRepository.getPayableTransfer(
      transferId,
      userId,
      now,
    );
    if (!payable?.paymentExpiresAt) {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Transfer payment window has expired',
        status: HttpStatus.CONFLICT,
      });
    }

    const live = await this.paymentsRepository.getLiveTransferIntent(
      transferId,
      now,
      method,
    );
    if (live) return toPaymentIntent(live);

    let attempt: PaymentAttemptRow;
    try {
      attempt = await this.paymentsRepository.withTransaction(
        async (client) => {
          await this.paymentsRepository.expirePendingPaymentsForTransfer(
            transferId,
            client,
          );
          return this.paymentsRepository.createPayment(
            {
              bookingId: payable.ticket.bookingId,
              transferId,
              method,
              amount: Number(payable.amount),
              status: 'pending',
              kind: 'transfer',
              transactionRef: this.generateTransactionRef(),
              providerRequestId: crypto.randomUUID(),
              // Frozen at accept: a new attempt never buys more time.
              expiresAt: payable.paymentExpiresAt,
            },
            client,
          );
        },
      );
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        const winner = await this.paymentsRepository.getLiveTransferIntent(
          transferId,
          new Date(),
          method,
        );
        if (winner) return toPaymentIntent(winner);
      }
      throw error;
    }

    const handle = await this.openGatewayIntent(attempt, gateway, {
      description: `PrimeSeat transfer ${attempt.transactionRef}`,
      redirectUrl: `${this.feBaseUrl}/tickets/${payable.ticketId}/transfer/payment`,
      fallbackWindowSeconds: TRANSFER_PAYMENT_WINDOW_SECONDS,
    });
    if (!handle) return this.latestTransferIntent(transferId);

    return toPaymentIntent({
      ...attempt,
      payUrl: handle.payUrl,
      qrPayload: handle.kind === 'qr' ? handle.qrPayload : null,
      deeplink: handle.kind === 'qr' ? handle.deeplink : null,
      expiresAt: handle.expiresAt,
    });
  }

  /** Read-only view of a transfer charge (the payment page on reload). */
  async getTransferIntent(
    userId: string,
    transferId: string,
  ): Promise<PaymentIntent> {
    const transfer = await this.paymentsRepository.getTransferForRecipient(
      transferId,
      userId,
    );
    if (!transfer) throw new NotFoundException('Transfer not found');

    return this.latestTransferIntent(transferId);
  }

  /**
   * The provider call happens outside the transaction: an HTTP round trip must
   * never hold a row lock. The handle is written with a conditional update, so
   * an attempt expired meanwhile is not resurrected.
   */
  private async openGatewayIntent(
    attempt: PaymentAttemptRow,
    gateway: PaymentGateway,
    context: GatewayIntentContext,
  ): Promise<GatewayPayment | null> {
    const expiresAt =
      attempt.expiresAt ??
      new Date(Date.now() + context.fallbackWindowSeconds * 1000);

    let handle: GatewayPayment;
    try {
      handle = await gateway.createPayment({
        orderId: attempt.transactionRef!,
        // Same request id as the stored row: a retried create returns the same
        // charge on the provider side instead of opening a second one.
        requestId: attempt.providerRequestId ?? crypto.randomUUID(),
        amount: Math.round(Number(attempt.amount)),
        description: context.description,
        expiresAt,
        redirectUrl: context.redirectUrl,
        ipnUrl: `${this.publicApiBaseUrl}/payments/ipn/${gateway.provider}`,
      });
    } catch (error) {
      // No handle means this attempt can never be paid: close it so the next
      // create starts clean, then report the provider as unavailable.
      await this.paymentsRepository.expirePaymentIfPending(attempt.id);
      this.logger.error(
        `gateway create failed: payment=${attempt.id} provider=${gateway.provider} error=${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      throw new AppException({
        code: ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Payment provider is unavailable, please retry',
        status: HttpStatus.BAD_GATEWAY,
      });
    }

    const attached = await this.paymentsRepository.attachGatewayIntent(
      attempt.id,
      {
        payUrl: handle.payUrl,
        qrPayload: handle.kind === 'qr' ? handle.qrPayload : null,
        deeplink: handle.kind === 'qr' ? handle.deeplink : null,
        expiresAt: handle.expiresAt,
      },
    );
    // Settled or expired while the provider was answering: the handle is stale.
    return attached.count === 0 ? null : handle;
  }

  private async latestIntent(bookingId: string): Promise<PaymentIntent> {
    const now = new Date();
    const live = await this.paymentsRepository.getLiveBookingIntent(
      bookingId,
      now,
    );
    if (live) return toPaymentIntent(live);

    const latest =
      await this.paymentsRepository.getLatestBookingPayment(bookingId);
    if (!latest) throw new NotFoundException('No payment attempt found');

    return toPaymentIntent(latest);
  }

  private async latestTransferIntent(
    transferId: string,
  ): Promise<PaymentIntent> {
    const live = await this.paymentsRepository.getLiveTransferIntent(
      transferId,
      new Date(),
    );
    if (live) return toPaymentIntent(live);

    const latest =
      await this.paymentsRepository.getLatestTransferPayment(transferId);
    if (!latest) throw new NotFoundException('No payment attempt found');

    return toPaymentIntent(latest);
  }

  private resolveGateway(method: PaymentMethod) {
    try {
      return this.gatewayRegistry.forMethod(method);
    } catch (error) {
      if (error instanceof GatewayNotConfiguredError) {
        throw new AppException({
          code: ERROR_CODES.SERVICE_UNAVAILABLE,
          message: `Payment method "${method}" is not available`,
          status: HttpStatus.SERVICE_UNAVAILABLE,
        });
      }
      throw error;
    }
  }

  private generateTransactionRef(): string {
    return `PS-${crypto
      .randomBytes(6)
      .toString('base64url')
      .toUpperCase()
      .slice(0, 8)}`;
  }

  /** Structural P2002 check — this service must not import the generated client. */
  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}
