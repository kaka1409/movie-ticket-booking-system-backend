import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { MUTATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import type { Prisma, TransferStatus } from 'src/generated/prisma/client';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import { OPEN_TRANSFER_STATUSES } from '../constants';
import { TRANSFER_PAYMENT_WINDOW_SECONDS } from 'src/common/constants/booking';
import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from '../schemas/transfer.response.schema';

/**
 * Whole-ticket transfer: the recipient buys the ticket, the sender is refunded
 * and entitlement moves only when the money is captured.
 *
 * State machine (contract §7.4):
 *
 *   create  → pending          (offer sent, QR revoked, amount frozen)
 *   accept  → awaiting_payment (recipient's 15-minute payment window opens)
 *   capture → accepted         (ownership + new QR + sender refund, one transaction)
 *   decline / cancel / lapse → declined | cancelled | expired
 *
 * `awaiting_payment` is never a "nearly done" state: if it lapses it is
 * terminal and the sender has to send the ticket again, because the payment
 * deadline can never be extended.
 */
@Injectable()
export class TicketTransferService {
  private readonly logger = new Logger(TicketTransferService.name);

  constructor(
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
    private readonly redisLock: RedisLockService,
  ) {}

  /**
   * Open an offer. `requireModifiableTicket` is the right preamble here: an
   * existing open deal has revoked the QR, so the generic TICKET_NOT_ACTIVE
   * answer would hide the real reason — it reports TICKET_TRANSFER_PENDING
   * instead, and otherwise guarantees a usable ticket.
   */
  async createTicketTransfer(
    ticketId: string,
    senderId: string,
    dto: CreateTransferDto,
  ) {
    const ticket = await this.ticketsService.requireModifiableTicket(
      ticketId,
      senderId,
    );
    requireModificationWindow(ticket.booking.showtime, 'transfer');

    const recipient = await this.resolveTransferRecipient(dto);
    if (recipient.id === senderId) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Cannot transfer a ticket to yourself',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    const now = new Date();
    let transfer: Awaited<ReturnType<TicketsRepository['createTransfer']>>;
    try {
      transfer = await this.ticketsRepository.withTransaction(
        async (client) => {
          const created = await this.ticketsRepository.createTransfer(
            {
              ticketId,
              senderId,
              recipientId: recipient.id,
              // Frozen here: the recipient pays the whole ticket (seats + snacks)
              // and the sender is refunded exactly this, so the two payments can
              // never disagree later.
              amount: ticket.booking.totalPrice,
              status: 'pending',
            },
            client,
          );
          // The old QR dies the moment an offer exists: two usable credentials
          // for one ticket is the one thing a transfer must never allow.
          await this.ticketsRepository.updateTicket(
            ticketId,
            { revokedAt: now },
            client,
          );
          return created;
        },
      );
    } catch (error: unknown) {
      // The pre-check above is check-then-act; the partial unique index
      // `ticket_transfer_one_open_per_ticket` is the real arbiter. A lost race
      // must answer exactly like the pre-check did.
      if (this.isUniqueConstraintError(error)) throw this.alreadyOpen();
      throw error;
    }

    void this.notificationsService.notifyTransferReceived({
      recipientId: recipient.id,
      senderId,
      ticketId,
    });

    return TransferDetailResponseSchema.parse(transfer);
  }

  /**
   * Accept is a *pure* state transition — it never talks to a gateway. It stamps
   * the 15-minute payment window; the payment page then opens the charge
   * through `POST /payments/transfers/:id/create`. Ownership still belongs to
   * the sender, and the QR stays revoked from `create`.
   */
  async acceptTicketTransfer(transferId: string, recipientId: string) {
    const transfer = await this.requireTransfer(transferId);

    if (transfer.recipientId !== recipientId) {
      throw new AppException({
        code: ERROR_CODES.NOT_TRANSFER_RECIPIENT,
        message: 'Only the recipient can accept this transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }
    if (transfer.status !== 'pending') {
      throw this.notPending('Transfer is no longer awaiting a decision');
    }

    // The ban can land between offer creation and this accept — re-check the
    // recipient's status before opening the payment window.
    const recipient = await this.ticketsRepository.getUserByIdOrEmail({
      id: recipientId,
    });
    this.requireActiveRecipient(recipient);

    // The decision can land long after the sender opened the transfer — a
    // ticket already inside the showtime cutoff is no longer transferable.
    requireModificationWindow(transfer.ticket.booking.showtime, 'transfer');

    const paymentExpiresAt = new Date(
      Date.now() + TRANSFER_PAYMENT_WINDOW_SECONDS * 1000,
    );
    const claimed = await this.ticketsRepository.startTransferPaymentWindow(
      transfer.id,
      paymentExpiresAt,
    );
    // A decline (or the sweep) won the race between the read and this write.
    if (claimed.count === 0) {
      throw this.notPending('Transfer is no longer awaiting a decision');
    }

    void this.notificationsService.notifyTransferAwaitingPayment({
      senderId: transfer.senderId,
      recipientId: transfer.recipientId,
      ticketId: transfer.ticketId,
    });

    return TransferDecisionResponseSchema.parse({
      id: transfer.id,
      status: 'awaiting_payment',
    });
  }

  /** Recipient walks away — from the offer, or from an unpaid window. */
  async declineTicketTransfer(transferId: string, recipientId: string) {
    const transfer = await this.requireTransfer(transferId);

    if (transfer.recipientId !== recipientId) {
      throw new AppException({
        code: ERROR_CODES.NOT_TRANSFER_RECIPIENT,
        message: 'Only the recipient can decline this transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }
    if (!this.isOpen(transfer.status)) {
      throw this.notPending('Transfer is no longer open');
    }

    const closed = await this.closeTransfer(
      transfer.ticketId,
      async (client) => {
        const result = await this.ticketsRepository.declineTransfer(
          transfer.id,
          recipientId,
          client,
        );
        if (result.count === 0) return false;
        await this.ticketsRepository.expirePendingPaymentsForTransfer(
          transfer.id,
          client,
        );
        return true;
      },
    );
    if (!closed) throw this.notPending('Transfer is no longer open');

    void this.notificationsService.notifyTransferDeclined({
      senderId: transfer.senderId,
      recipientId: transfer.recipientId,
      ticketId: transfer.ticketId,
    });

    return TransferDecisionResponseSchema.parse({
      id: transfer.id,
      status: 'declined',
    });
  }

  /**
   * Sender withdraws the offer. A live payment window is off-limits (the
   * recipient may be mid-checkout, and verdict there is a refund); an
   * `awaiting_payment` whose deadline already passed is dead weight and may go.
   */
  async cancelTicketTransfer(ticketId: string, senderId: string) {
    // The open transfer is what revoked this ticket's QR, so the active-state
    // guard must not run here — otherwise only the recipient could end it.
    await this.ticketsService.requireOwnedTicket(ticketId, senderId);
    const transfer =
      await this.ticketsRepository.getOpenTransferByTicketId(ticketId);
    if (!transfer) throw this.notPending('No open transfer for this ticket');

    if (transfer.senderId !== senderId) {
      throw new AppException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Only the sender can cancel a transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }

    // Friendly pre-check only; the deadline is re-decided in SQL below.
    if (this.isPaymentWindowLive(transfer)) {
      throw new AppException({
        code: ERROR_CODES.TRANSFER_PAYMENT_IN_PROGRESS,
        message:
          'The recipient is paying for this transfer — it can no longer be cancelled',
        status: HttpStatus.CONFLICT,
      });
    }

    const now = new Date();
    const closed = await this.closeTransfer(ticketId, async (client) => {
      const result = await this.ticketsRepository.cancelTransfer(
        transfer.id,
        senderId,
        now,
        client,
      );
      if (result.count === 0) return false;
      await this.ticketsRepository.expirePendingPaymentsForTransfer(
        transfer.id,
        client,
      );
      return true;
    });
    if (!closed) throw this.notPending('No open transfer for this ticket');

    void this.notificationsService.notifyTransferCancelled({
      recipientId: transfer.recipientId,
      senderId,
      ticketId,
    });

    return TransferDecisionResponseSchema.parse({
      id: transfer.id,
      status: 'cancelled',
    });
  }

  /**
   * Lapse sweep, every minute. Two different deadlines, one owner:
   *
   * - `pending` offer: dies 2 hours before the showtime (`MUTATION_WINDOW_SECONDS`),
   *   the same cutoff accept re-checks. While it sits there it keeps the
   *   sender's QR revoked, i.e. the owner cannot check in.
   * - `awaiting_payment`: dies when its own 15-minute payment deadline passes.
   *   Terminal by design — the sender must send the ticket again.
   *
   * Each row is closed in its own transaction: the conditional flip decides the
   * race against a concurrent accept/decline/payment, and the QR is only
   * re-armed (plus the pending charge expired) when this pass actually closed
   * the row. Notifications go out after commit.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireLapsedTransfers() {
    await this.redisLock.withLock(
      'cron:ticket-transfer:expire-lapsed',
      120_000, // 2 minutes TTL
      async () => {
        const now = Date.now();
        const open = await this.ticketsRepository.getOpenTransfers();
        let expired = 0;

        for (const transfer of open) {
          if (!this.hasLapsed(transfer, now)) continue;

          const closed = await this.closeTransfer(
            transfer.ticket.id,
            async (client) => {
              const result = await this.ticketsRepository.expireTransfer(
                transfer.id,
                transfer.status,
                client,
              );
              if (result.count === 0) return false;
              await this.ticketsRepository.expirePendingPaymentsForTransfer(
                transfer.id,
                client,
              );
              return true;
            },
          );
          if (!closed) continue;

          expired++;
          void this.notificationsService.notifyTransferExpired({
            senderId: transfer.senderId,
            recipientId: transfer.recipientId,
            ticketId: transfer.ticket.id,
          });
        }

        if (expired > 0) {
          this.logger.log(`cleanup: ${expired} transfers expired`);
        }
      },
    );
  }

  /**
   * One transaction per closed row: the conditional flip, the recipient's dead
   * charge and the QR re-arm must land together, or a ticket can be left with a
   * live QR while an offer still claims it.
   */
  private closeTransfer(
    ticketId: string,
    close: (client: Prisma.TransactionClient) => Promise<boolean>,
  ): Promise<boolean> {
    return this.ticketsRepository.withTransaction(async (client) => {
      const closed = await close(client);
      if (!closed) return false;
      await this.ticketsRepository.clearTicketRevokeIfNoOpenTransfer(
        ticketId,
        client,
      );
      return true;
    });
  }

  /** `pending` = accept cutoff; `awaiting_payment` = its own payment deadline. */
  private hasLapsed(
    transfer: {
      status: TransferStatus;
      paymentExpiresAt: Date | null;
      ticket: { booking: { showtime: { date: Date; startTime: Date } } };
    },
    now: number,
  ): boolean {
    if (transfer.status === 'awaiting_payment') {
      // `null` is only reachable through manual DB surgery: an accepted deal
      // always carries a deadline, so treat it as lapsed instead of alive.
      return (transfer.paymentExpiresAt?.getTime() ?? 0) <= now;
    }
    const cutoff =
      getShowtimeStart(transfer.ticket.booking.showtime).getTime() -
      MUTATION_WINDOW_SECONDS * 1000;
    return now >= cutoff;
  }

  private isPaymentWindowLive(transfer: {
    status: TransferStatus;
    paymentExpiresAt: Date | null;
  }): boolean {
    if (transfer.status !== 'awaiting_payment') return false;
    return (transfer.paymentExpiresAt?.getTime() ?? 0) > Date.now();
  }

  private isOpen(status: TransferStatus): boolean {
    return OPEN_TRANSFER_STATUSES.includes(status);
  }

  private async resolveTransferRecipient(dto: CreateTransferDto) {
    if (!dto.recipientId && !dto.recipientEmail) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Either recipientId or recipientEmail is required',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    const recipient = await this.ticketsRepository.getUserByIdOrEmail(
      dto.recipientId
        ? { id: dto.recipientId }
        : { email: dto.recipientEmail as string },
    );
    if (!recipient) {
      // 422, not 404: the ticket exists, the *recipient* does not.
      throw new AppException({
        code: ERROR_CODES.RECIPIENT_NOT_FOUND,
        message: 'Recipient user not found',
        status: HttpStatus.UNPROCESSABLE_ENTITY,
      });
    }
    this.requireActiveRecipient(recipient);
    return recipient;
  }

  /**
   * A banned account cannot receive a ticket: it cannot log in to accept the
   * offer, let alone pay for it. Same answer the auth flows give a banned
   * credential mutation — 403 ACCOUNT_BANNED.
   */
  private requireActiveRecipient(recipient: { status?: string } | null) {
    if (recipient?.status === 'banned') {
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }
  }

  private async requireTransfer(transferId: string) {
    const transfer = await this.ticketsRepository.getTransferById(transferId);
    if (!transfer) throw new NotFoundException('Transfer not found');
    return transfer;
  }

  private alreadyOpen(): AppException {
    return new AppException({
      code: ERROR_CODES.TICKET_TRANSFER_PENDING,
      message: 'This ticket already has an open transfer',
      status: HttpStatus.CONFLICT,
    });
  }

  private notPending(message: string): AppException {
    return new AppException({
      code: ERROR_CODES.TRANSFER_NOT_PENDING,
      message,
      status: HttpStatus.CONFLICT,
    });
  }

  /**
   * Prisma's P2002 (unique violation), checked structurally so the service
   * never imports the generated client — the transfer suite runs under jest,
   * where that client cannot load.
   */
  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}
