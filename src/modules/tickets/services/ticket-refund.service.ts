import { HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_FEE } from 'src/common/constants/booking';
import { TicketsService } from './tickets.service';
import { requireModificationWindow } from '../ticket-mutation-window';

export interface CancelResult {
  success: boolean;
  refundStatus: 'processing' | 'none';
  refundAmount: number;
}

/**
 * Ticket cancellation — the entitlement dies, the seats go back on sale, the
 * money (minus a flat fee) comes back as a refund row.
 *
 * The refund lands as `processing`, not `succeeded`: this backend simulates
 * the gateway, and claiming the money reached the card would be dishonest.
 * The FE cancel page already expects exactly this shape.
 */
@Injectable()
export class TicketRefundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ticketsService: TicketsService,
  ) {}

  async cancelTicketWithRefund(
    ticketId: string,
    ownerId: string,
  ): Promise<CancelResult> {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
      ticketId,
      ownerId,
    );

    requireModificationWindow(ticket.booking.showtime, 'cancel');

    const totalPrice = Number(ticket.booking.totalPrice);
    // The fee never eats more than the ticket cost — a ticket cheaper than
    // the fee still cancels, it just refunds 0. Clamping (not rejecting)
    // keeps "cancel" available to every holder.
    const refundAmount = Math.max(0, totalPrice - CANCELLATION_FEE);

    const latestPayment = await this.prisma.payment.findFirst({
      where: { bookingId: ticket.bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (!latestPayment) {
      throw new AppException({
        code: ERROR_CODES.REFUND_NOT_ALLOWED,
        message: 'No original payment to refund against',
        status: HttpStatus.CONFLICT,
      });
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // 1. Kill the entitlement (QR dies with it via revokedAt).
      await tx.ticket.update({
        where: { id: ticketId },
        data: { status: 'refunded', revokedAt: now },
      });
      // 2. Close the order.
      await tx.booking.update({
        where: { id: ticket.bookingId },
        data: { status: 'cancelled' },
      });
      // 3. Seats go back on sale immediately.
      await tx.seatReservation.deleteMany({
        where: { bookingId: ticket.bookingId },
      });
      // 4. Money back (minus fee) — processing, the gateway settles it.
      if (refundAmount > 0) {
        await tx.refund.create({
          data: {
            paymentId: latestPayment.id,
            amount: refundAmount,
            status: 'processing',
            reason: 'user_cancelled',
          },
        });
      }
    });

    return {
      success: true,
      refundStatus: refundAmount > 0 ? 'processing' : 'none',
      refundAmount,
    };
  }
}
