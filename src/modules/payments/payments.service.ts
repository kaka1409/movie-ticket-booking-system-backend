import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { randomPaymentFailReason } from 'src/common/constants/booking';
import { PAYMENT_METHODS } from 'src/common/constants/payment-methods';
import type { Prisma } from 'src/generated/prisma/client';
import { TicketsService } from '../tickets/services/tickets.service';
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
    private readonly prisma: PrismaService,
    private readonly ticketsService: TicketsService,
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
   * Payment simulation (contract §4.10). Ownership enforced (foreign booking
   * → 404, never leaked). Only `pending` bookings inside the payment window
   * are payable; success flips the booking to `paid` and mints the ticket,
   * failure stores a reason (FE i18n enum) and keeps the booking `pending`.
   */
  async payBooking(
    userId: string,
    bookingId: string,
    method: string,
  ): Promise<PayResult> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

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

    // Simulation: 50/50 outcome (deterministic gateway swap-in point)
    const isSuccess = Math.random() < 0.5;

    if (isSuccess) {
      const transactionRef = this.generatePaymentTransactionRef();
      await this.prisma.$transaction(async (tx) => {
        await this.recordPaymentAttempt(tx, bookingId, {
          method,
          amount: Number(booking.totalPrice),
          status: 'success',
          transactionRef,
          reason: null,
        });
        await tx.booking.update({
          where: { id: bookingId },
          data: { status: 'paid' },
        });
        // The ticket shares this transaction's atomicity — a paid booking
        // without an entitlement (or vice versa) must never exist.
        await this.ticketsService.issueTicketForPaidBooking(
          bookingId,
          userId,
          tx,
        );
      });
      // Money moved: keep the transaction ref next to the actor, because a
      // later retry settles a *new* row and this ref would otherwise vanish
      // into the payment history unnoticed.
      this.logger.log(
        `payment success: booking=${booking.id} user=${userId} amount=${Number(booking.totalPrice)} method=${method} ref=${transactionRef}`,
      );
      return { status: 'success', transactionRef, reason: null };
    }

    const reason = randomPaymentFailReason();
    await this.recordPaymentAttempt(this.prisma, bookingId, {
      method,
      amount: Number(booking.totalPrice),
      status: 'failed',
      transactionRef: null,
      reason,
    });
    // A failed attempt stays in history as its own row (never overwritten),
    // so this warning is context for the operator, not the only record.
    this.logger.warn(
      `payment failed: booking=${booking.id} user=${userId} amount=${Number(booking.totalPrice)} method=${method} reason=${reason}`,
    );
    return { status: 'failed', transactionRef: null, reason };
  }

  /**
   * Record one attempt. `bookingId` is no longer unique on Payment (a booking
   * collects one row per attempt plus modification top-ups), so `upsert` is
   * impossible — the rule is: reuse the latest still-`pending` booking-kind
   * row, otherwise append. Failed rows are history and are never touched.
   */
  private async recordPaymentAttempt(
    db: Prisma.TransactionClient | PrismaService,
    bookingId: string,
    attempt: {
      method: string;
      amount: number;
      status: 'success' | 'failed';
      transactionRef: string | null;
      reason: string | null;
    },
  ) {
    const pending = await db.payment.findFirst({
      where: { bookingId, kind: 'booking', status: 'pending' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (pending) {
      await db.payment.update({
        where: { id: pending.id },
        data: {
          method: attempt.method,
          status: attempt.status,
          transactionRef: attempt.transactionRef,
          reason: attempt.reason,
        },
      });
    } else {
      await db.payment.create({
        data: {
          bookingId,
          method: attempt.method,
          amount: attempt.amount,
          status: attempt.status,
          kind: 'booking',
          transactionRef: attempt.transactionRef,
          reason: attempt.reason,
        },
      });
    }
  }

  /** "PS-" + 8 base64url chars (payment.transaction_ref unique, collision negligible). */
  private generatePaymentTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
