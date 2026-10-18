import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_FEE } from 'src/common/constants/booking';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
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
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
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

    const latestPayment = await this.ticketsRepository.findLatestBookingPayment(
      ticket.bookingId,
    );
    if (!latestPayment) {
      throw new AppException({
        code: ERROR_CODES.REFUND_NOT_ALLOWED,
        message: 'No original payment to refund against',
        status: HttpStatus.CONFLICT,
      });
    }

    const now = new Date();
    await this.ticketsRepository.withTransaction(async (tx) => {
      await this.ticketsRepository.updateTicket(
        ticketId,
        { status: 'refunded', revokedAt: now },
        tx,
      );
      await this.ticketsRepository.updateBooking(
        ticket.bookingId,
        { status: 'cancelled' },
        tx,
      );
      await this.ticketsRepository.deleteSeatReservations(ticket.bookingId, tx);
      if (refundAmount > 0) {
        await this.ticketsRepository.createRefund(
          {
            paymentId: latestPayment.id,
            amount: refundAmount,
            status: 'processing',
            reason: 'user_cancelled',
          },
          tx,
        );
      }
    });

    void this.notificationsService.notifyTicketCancelled({
      userId: ownerId,
      ticketId,
    });

    return {
      success: true,
      refundStatus: refundAmount > 0 ? 'processing' : 'none',
      refundAmount,
    };
  }
}
