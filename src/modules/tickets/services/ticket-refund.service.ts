import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import type { CancelResult } from '../interfaces/cancel-result.interface';

/**
 * Cancel kills entitlement (revokedAt), frees the seats and refunds everything
 * the current owner paid as `processing` (simulated gateway — never claim
 * succeeded; shape matches the FE cancel page).
 *
 * The policy is time-gated, not fee-gated: a cancel outside the mutation window
 * is refused and one inside it refunds 100% of seats + snacks.
 *
 * Who gets the money depends on how the ticket was acquired: a ticket bought
 * directly refunds its order (and the order is cancelled), while one received
 * through a settled transfer refunds the **recipient's** transfer charge — the
 * sender's order was already refunded when the deal settled, so touching it
 * again would pay twice.
 */
@Injectable()
export class TicketRefundService {
  private readonly logger = new Logger(TicketRefundService.name);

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

    const viaTransfer = await this.ticketsRepository.getOwningAcceptedTransfer(
      ticketId,
      ownerId,
    );
    const payment = viaTransfer
      ? await this.ticketsRepository.getLatestSuccessfulTransferPayment(
          viaTransfer.id,
        )
      : await this.ticketsRepository.getLatestBookingPayment(ticket.bookingId);
    if (!payment) {
      throw new AppException({
        code: ERROR_CODES.REFUND_NOT_ALLOWED,
        message: 'No original payment to refund against',
        status: HttpStatus.CONFLICT,
      });
    }

    // The transfer amount is frozen at creation and is exactly what the
    // recipient paid, so it wins over a booking total that may have drifted.
    const refundAmount = viaTransfer
      ? Number(viaTransfer.amount)
      : Number(ticket.booking.totalPrice);

    const now = new Date();
    await this.ticketsRepository.withTransaction(async (tx) => {
      await this.ticketsRepository.updateTicket(
        ticketId,
        { status: 'refunded', revokedAt: now },
        tx,
      );
      // The booking is the *buyer's* order record: once it has been refunded
      // through a transfer settlement it stays as history, not "cancelled".
      if (!viaTransfer) {
        await this.ticketsRepository.updateBooking(
          ticket.bookingId,
          { status: 'cancelled' },
          tx,
        );
      }
      await this.ticketsRepository.deleteSeatReservations(ticket.bookingId, tx);
      if (refundAmount > 0) {
        await this.ticketsRepository.createRefund(
          {
            paymentId: payment.id,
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

    this.logger.log(
      `ticket refunded: ticket=${ticketId} user=${ownerId} amount=${refundAmount} status=processing via=${viaTransfer ? 'transfer' : 'booking'}`,
    );

    return {
      success: true,
      refundStatus: refundAmount > 0 ? 'processing' : 'none',
      refundAmount,
    };
  }
}
