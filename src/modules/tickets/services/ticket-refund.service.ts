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

/** Cancel kills entitlement (revokedAt), frees seats, refunds total−fee as processing (simulated gateway — never claim succeeded; shape matches FE cancel page). */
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
      await tx.ticket.update({
        where: { id: ticketId },
        data: { status: 'refunded', revokedAt: now },
      });
      await tx.booking.update({
        where: { id: ticket.bookingId },
        data: { status: 'cancelled' },
      });
      await tx.seatReservation.deleteMany({
        where: { bookingId: ticket.bookingId },
      });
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
