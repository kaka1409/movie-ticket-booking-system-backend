import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PaymentsRepository } from './payments.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { randomPaymentFailReason } from 'src/common/constants/booking';
import { PAYMENT_METHODS } from 'src/common/constants/payment-methods';
import type {
  Prisma,
  PaymentMethod,
  PaymentFailReason,
} from 'src/generated/prisma/client';
import { TicketsService } from '../tickets/services/tickets.service';
import { NotificationsService } from '../notifications/notifications.service';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export interface PayResult {
  status: 'success' | 'failed';
  transactionRef: string | null;
  reason: string | null;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** Static payment-method catalog (contract §4.5). */
  getAllPaymentMethods(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    return PAYMENT_METHODS.map((method) => ({
      id: method.id,
      name: method.name[locale],
      description: method.description[locale],
    }));
  }

  /**
   * Simulated pay (§4.10): 404 on foreign booking; only pending in-window
   * payable; success→paid+ticket, fail→reason kept pending.
   */
  async payBooking(
    userId: string,
    bookingId: string,
    method: PaymentMethod,
  ): Promise<PayResult> {
    const booking = await this.paymentsRepository.findBookingById(bookingId);

    if (!booking || booking.userId !== userId) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== 'pending') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Booking is not payable',
        status: HttpStatus.CONFLICT,
      });
    }

    if (!booking.expiresAt || booking.expiresAt.getTime() <= Date.now()) {
      throw new AppException({
        code: ERROR_CODES.BOOKING_EXPIRED,
        message: 'Payment window has expired',
        status: HttpStatus.CONFLICT,
      });
    }

    const isSuccess = Math.random() < 0.5;

    if (isSuccess) {
      const transactionRef = this.generatePaymentTransactionRef();
      const ticket = await this.paymentsRepository.withTransaction(
        async (tx) => {
          await this.recordPaymentAttempt(
            bookingId,
            {
              method,
              amount: Number(booking.totalPrice),
              status: 'success',
              transactionRef,
              reason: null,
            },
            tx,
          );
          await this.paymentsRepository.markBookingPaid(bookingId, tx);
          return this.ticketsService.issueTicketForPaidBooking(
            bookingId,
            userId,
            tx,
          );
        },
      );
      // Money moved: keep the transaction ref next to the actor, because a
      // later retry settles a *new* row and this ref would otherwise vanish
      // into the payment history unnoticed.
      this.logger.log(
        `payment success: booking=${booking.id} user=${userId} amount=${Number(booking.totalPrice)} method=${method} ref=${transactionRef}`,
      );
      // Fire-and-forget, after commit: a notification failure must never
      // affect the settled payment.
      void this.notificationsService.notifyPaymentSuccess({
        userId,
        ticketId: ticket.id,
      });
      return { status: 'success', transactionRef, reason: null };
    }

    const reason = randomPaymentFailReason();
    await this.recordPaymentAttempt(bookingId, {
      method,
      amount: Number(booking.totalPrice),
      status: 'failed',
      transactionRef: null,
      reason,
    });
    this.logger.warn(
      `payment failed: booking=${booking.id} user=${userId} amount=${Number(booking.totalPrice)} method=${method} reason=${reason}`,
    );
    return { status: 'failed', transactionRef: null, reason };
  }

  /**
   * One attempt: `bookingId` non-unique (attempts+top-ups) so no upsert —
   * reuse latest pending booking-kind row, else append; failed rows untouched.
   */
  private async recordPaymentAttempt(
    bookingId: string,
    attempt: {
      method: PaymentMethod;
      amount: number;
      status: 'success' | 'failed';
      transactionRef: string | null;
      reason: PaymentFailReason | null;
    },
    client?: Prisma.TransactionClient,
  ) {
    const pending =
      await this.paymentsRepository.findLatestPendingBookingPayment(
        bookingId,
        client,
      );

    if (pending) {
      await this.paymentsRepository.updatePayment(
        pending.id,
        {
          method: attempt.method,
          status: attempt.status,
          transactionRef: attempt.transactionRef,
          reason: attempt.reason,
        },
        client,
      );
    } else {
      await this.paymentsRepository.createPayment(
        {
          bookingId,
          method: attempt.method,
          amount: attempt.amount,
          status: attempt.status,
          kind: 'booking',
          transactionRef: attempt.transactionRef,
          reason: attempt.reason,
        },
        client,
      );
    }
  }

  private generatePaymentTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
