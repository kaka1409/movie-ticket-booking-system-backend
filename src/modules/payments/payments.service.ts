import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { randomPaymentFailReason } from 'src/common/constants/booking';
import { PAYMENT_METHODS } from 'src/common/constants/payment-methods';

export interface PayResult {
  status: 'success' | 'failed';
  transactionRef: string | null;
  reason: string | null;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Static payment-method catalog (contract §4.5). */
  getPaymentMethods() {
    return PAYMENT_METHODS;
  }

  /**
   * Payment simulation (contract §4.10). Ownership enforced (foreign booking
   * → 404, never leaked). Only `pending` bookings inside the payment window
   * are payable; success flips the booking to `paid`, failure stores a reason
   * (FE i18n enum) and keeps the booking `pending` for retry.
   */
  async payBooking(
    userId: string,
    bookingId: string,
    method: string,
  ): Promise<PayResult> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true },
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
      const transactionRef = this.generateTransactionRef();
      await this.prisma.$transaction([
        this.prisma.payment.upsert({
          where: { bookingId },
          update: { method, status: 'success', transactionRef, reason: null },
          create: {
            bookingId,
            method,
            amount: booking.totalPrice,
            status: 'success',
            transactionRef,
          },
        }),
        this.prisma.booking.update({
          where: { id: bookingId },
          data: { status: 'paid' },
        }),
      ]);
      return { status: 'success', transactionRef, reason: null };
    }

    const reason = randomPaymentFailReason();
    await this.prisma.payment.upsert({
      where: { bookingId },
      update: { method, status: 'failed', reason },
      create: {
        bookingId,
        method,
        amount: booking.totalPrice,
        status: 'failed',
        reason,
      },
    });
    return { status: 'failed', transactionRef: null, reason };
  }

  /** "PS-" + 8 base64url chars (payment.transaction_ref unique, collision negligible). */
  private generateTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
