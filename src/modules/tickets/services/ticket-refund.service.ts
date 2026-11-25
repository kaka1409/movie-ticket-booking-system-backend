import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import type { CancelResult } from '../interfaces/cancel-result.interface';

/**
 * Cancel kills entitlement (revokedAt), frees the seats and queues the refund
 * as `pending` — the payments outbox worker executes the provider call and
 * owns every later status. The wire still reports 'processing' (in flight),
 * matching the FE cancel page.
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

  /**
   * Customer cancel: owner + active ticket + inside the mutation window, then
   * the shared refund path (`refundTicket`) decides who gets paid back.
   */
  async cancelTicketWithRefund(
    ticketId: string,
    ownerId: string,
  ): Promise<CancelResult> {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
      ticketId,
      ownerId,
    );

    requireModificationWindow(ticket.booking.showtime, 'cancel');

    return this.refundTicket({
      ticketId,
      ownerId,
      bookingId: ticket.bookingId,
      bookingTotalPrice: Number(ticket.booking.totalPrice),
      reason: 'user_cancelled',
    });
  }

  /**
   * Staff cancel: no owner check and no 2-hour window — the showtime gates are
   * the customer's, not the desk's. The ticket must still be usable (a used or
   * mid-transfer entitlement has nothing left to revoke cleanly), the booking
   * paid, and the money path is identical to the customer flow.
   */
  async adminCancelTicket(ticketId: string): Promise<CancelResult> {
    const ticket =
      await this.ticketsRepository.getTicketForAdminCancel(ticketId);
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    if (ticket.status !== 'active' || ticket.revokedAt) {
      throw new AppException({
        code: ERROR_CODES.TICKET_NOT_ACTIVE,
        message: 'Ticket is not active',
        status: HttpStatus.CONFLICT,
      });
    }
    if (ticket.booking.status !== 'paid') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Booking is not paid',
        status: HttpStatus.CONFLICT,
      });
    }

    return this.refundTicket({
      ticketId,
      ownerId: ticket.ownerId,
      bookingId: ticket.bookingId,
      bookingTotalPrice: Number(ticket.booking.totalPrice),
      reason: 'admin_cancelled',
    });
  }

  /**
   * Shared money path: resolve who paid (buyer vs settled-transfer recipient),
   * revoke the entitlement, free the seats and queue the refund in one
   * transaction. `reason` distinguishes customer cancels from staff ones.
   */
  private async refundTicket(params: {
    ticketId: string;
    ownerId: string;
    bookingId: string;
    bookingTotalPrice: number;
    reason: 'user_cancelled' | 'admin_cancelled';
  }): Promise<CancelResult> {
    const { ticketId, ownerId, bookingId, bookingTotalPrice, reason } = params;

    const viaTransfer = await this.ticketsRepository.getOwningAcceptedTransfer(
      ticketId,
      ownerId,
    );
    // Settlement identity, not recency: the payment that actually settled
    // this order/deal is the only correct refund target — a late duplicate
    // charge is successful too, but it already carries its own refund.
    const lookup = viaTransfer
      ? await this.ticketsRepository.getTransferSettlementPayment(
          viaTransfer.id,
          viaTransfer.settledPaymentId,
        )
      : await this.ticketsRepository.getBookingSettlementPayment(bookingId);
    if (!lookup.resolved) {
      // Several successful charges and no explicit settler: the winner cannot
      // be proven, so refunding ANY of them could pay the wrong rail. Fail
      // closed before the transaction — an operator must reconcile the row.
      throw new AppException({
        code: ERROR_CODES.SETTLEMENT_IDENTITY_UNRESOLVED,
        message:
          'Settlement payment cannot be determined for this order; manual reconciliation required',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
      });
    }
    const payment = lookup.payment;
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
      : bookingTotalPrice;

    const now = new Date();
    const notice = await this.ticketsRepository.withTransaction(
      async (client) => {
        // First write on purpose: the winner of a concurrent double-cancel is
        // decided by this conditional update, so the loser never reaches the
        // refund insert below.
        const revoked = await this.ticketsRepository.revokeTicketForRefund(
          ticketId,
          now,
          client,
        );
        if (revoked.count === 0) {
          throw new AppException({
            code: ERROR_CODES.TICKET_NOT_ACTIVE,
            message: 'Ticket is not active',
            status: HttpStatus.CONFLICT,
          });
        }
        // The booking is the *buyer's* order record: once it has been refunded
        // through a transfer settlement it stays as history, not "cancelled".
        if (!viaTransfer) {
          await this.ticketsRepository.updateBooking(
            bookingId,
            { status: 'cancelled' },
            client,
          );
        }
        await this.ticketsRepository.deleteSeatReservations(bookingId, client);
        if (refundAmount > 0) {
          // `pending` is the queueable state every creation path shares; the
          // dispatch worker claims it into `processing` before calling the
          // provider. The wire answer stays 'processing' (refund in flight).
          await this.ticketsRepository.createRefund(
            {
              paymentId: payment.id,
              amount: refundAmount,
              status: 'pending',
              reason,
            },
            client,
          );
        }
        // The owner is told the ticket died in the same transaction that
        // revoked it: the money path and its receipt commit together.
        return this.notificationsService.notifyTicketCancelledWithin(client, {
          userId: ownerId,
          ticketId,
        });
      },
      { timeout: 15_000 },
    );

    this.notificationsService.publishDelivered([notice]);

    this.logger.log(
      `ticket refunded: ticket=${ticketId} user=${ownerId} amount=${refundAmount} status=processing via=${viaTransfer ? 'transfer' : 'booking'} reason=${reason}`,
    );

    return {
      success: true,
      refundStatus: refundAmount > 0 ? 'processing' : 'none',
      refundAmount,
    };
  }
}
