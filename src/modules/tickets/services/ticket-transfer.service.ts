import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { requireModificationWindow } from '../utils/ticket-mutation-window.util';
import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from '../schemas/transfer.response.schema';

/** Transfer moves entitlement, not payer. Invariant: ≤1 usable QR — open sets revokedAt (old QR dead while pending); accept/decline/cancel clears it, re-arming one QR under (new) owner. */
@Injectable()
export class TicketTransferService {
  private readonly logger = new Logger(TicketTransferService.name);

  constructor(
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createTicketTransfer(
    ticketId: string,
    senderId: string,
    dto: CreateTransferDto,
  ) {
    const ticket = await this.ticketsService.requireActiveOwnedTicket(
      ticketId,
      senderId,
    );
    requireModificationWindow(ticket.booking.showtime, 'transfer');

    const seatIds = [...new Set(dto.seatIds)];
    const ownedSeatIds = new Set(ticket.booking.seats.map((row) => row.seatId));
    if (!seatIds.every((id) => ownedSeatIds.has(id))) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Some seats do not belong to this ticket',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    // One open transfer per ticket: the detail include, cancel and accept all
    // assume a single pending row. A seat-level overlap check would let two
    // disjoint-seat transfers coexist and silently hide one of them.
    const existingTransfer =
      await this.ticketsRepository.findPendingTransferByTicketId(ticketId);
    if (existingTransfer) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: 'This ticket already has a pending transfer',
        status: HttpStatus.CONFLICT,
      });
    }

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
      transfer = await this.ticketsRepository.withTransaction(async (tx) => {
        const created = await this.ticketsRepository.createTransfer(
          {
            ticket: { connect: { id: ticketId } },
            sender: { connect: { id: senderId } },
            recipient: { connect: { id: recipient.id } },
            transferSnacks: dto.transferSnacks ?? false,
            status: 'pending',
            seats: {
              create: seatIds.map((seatId) => ({
                seat: { connect: { id: seatId } },
              })),
            },
          },
          tx,
        );
        await this.ticketsRepository.updateTicket(
          ticketId,
          { revokedAt: now },
          tx,
        );
        return created;
      });
    } catch (error: unknown) {
      // The pre-check above is check-then-act; the partial unique index on
      // `ticket_transfer (ticket_id) WHERE status = 'pending'` is the real
      // arbiter. A lost race must answer exactly like the pre-check did.
      if (this.isUniqueConstraintError(error)) {
        throw new AppException({
          code: ERROR_CODES.CONFLICT,
          message: 'This ticket already has a pending transfer',
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }

    void this.notificationsService.notifyTransferReceived({
      recipientId: recipient.id,
      senderId,
      ticketId,
    });

    return TransferDetailResponseSchema.parse(transfer);
  }

  async cancelTicketTransfer(ticketId: string, senderId: string) {
    await this.ticketsService.requireActiveOwnedTicket(ticketId, senderId);
    const transfer = await this.requirePendingTransfer(ticketId);

    if (transfer.senderId !== senderId) {
      throw new AppException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Only the sender can cancel a transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }

    await this.ticketsRepository.withTransaction(async (tx) => {
      await this.ticketsRepository.updateTransfer(
        transfer.id,
        { status: 'cancelled' },
        tx,
      );
      await this.ticketsRepository.updateTicket(
        ticketId,
        { revokedAt: null },
        tx,
      );
    });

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

  async acceptTicketTransfer(transferId: string, recipientId: string) {
    const transfer = await this.requirePendingTransferById(transferId);

    if (transfer.recipientId !== recipientId) {
      throw new AppException({
        code: ERROR_CODES.NOT_TRANSFER_RECIPIENT,
        message: 'Only the recipient can accept this transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }

    // The decision can land long after the sender opened the transfer — a
    // ticket already inside the showtime cutoff is no longer transferable.
    requireModificationWindow(transfer.ticket.booking.showtime, 'transfer');

    await this.ticketsRepository.withTransaction(async (tx) => {
      await this.ticketsRepository.updateTransfer(
        transfer.id,
        { status: 'accepted' },
        tx,
      );
      await this.ticketsRepository.updateTicket(
        transfer.ticketId,
        { ownerId: recipientId, revokedAt: null },
        tx,
      );
    });

    void this.notificationsService.notifyTransferAccepted({
      senderId: transfer.senderId,
      recipientId: transfer.recipientId,
      ticketId: transfer.ticketId,
    });

    return TransferDecisionResponseSchema.parse({
      id: transfer.id,
      status: 'accepted',
    });
  }

  async declineTicketTransfer(transferId: string, recipientId: string) {
    const transfer = await this.requirePendingTransferById(transferId);

    if (transfer.recipientId !== recipientId) {
      throw new AppException({
        code: ERROR_CODES.NOT_TRANSFER_RECIPIENT,
        message: 'Only the recipient can decline this transfer',
        status: HttpStatus.FORBIDDEN,
      });
    }

    await this.ticketsRepository.withTransaction(async (tx) => {
      await this.ticketsRepository.updateTransfer(
        transfer.id,
        { status: 'declined' },
        tx,
      );
      await this.ticketsRepository.updateTicket(
        transfer.ticketId,
        { revokedAt: null },
        tx,
      );
    });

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
   * Lapsed-transfer sweep, every minute. The accept window closes one hour
   * before the showtime starts (`requireModificationWindow`), so a still
   * `pending` transfer past that point can never be accepted — and while it
   * sits there it also keeps the sender's QR revoked, i.e. the owner cannot
   * check in (`markTicketUsed` requires `revokedAt: null`).
   *
   * Each row is closed in its own transaction: the conditional flip decides the
   * race against a concurrent accept/decline, and the QR is only re-armed when
   * this pass actually closed the row. Notifications go out after commit.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireLapsedTransfers() {
    const now = Date.now();
    const open = await this.ticketsRepository.findActivePendingTransfers();
    let expired = 0;

    for (const transfer of open) {
      const cutoff =
        getShowtimeStart(transfer.ticket.booking.showtime).getTime() -
        CANCELLATION_WINDOW_SECONDS * 1000;
      if (now < cutoff) continue;

      const closed = await this.ticketsRepository.withTransaction(
        async (tx) => {
          const result = await this.ticketsRepository.expireTransfer(
            transfer.id,
            tx,
          );
          if (result.count === 0) return false;
          await this.ticketsRepository.clearTicketRevokeIfNoPendingTransfer(
            transfer.ticket.id,
            tx,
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
      this.logger.log(
        `cleanup: ${expired} transfers expired (accept window closed)`,
      );
    }
  }

  private async resolveTransferRecipient(dto: CreateTransferDto) {
    if (!dto.recipientId && !dto.recipientEmail) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Either recipientId or recipientEmail is required',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    const recipient = await this.ticketsRepository.findUserByIdOrEmail(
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
    return recipient;
  }

  private async requirePendingTransfer(ticketId: string) {
    const transfer =
      await this.ticketsRepository.findPendingTransferByTicketId(ticketId);
    if (!transfer) {
      throw new AppException({
        code: ERROR_CODES.TRANSFER_NOT_PENDING,
        message: 'No pending transfer for this ticket',
        status: HttpStatus.CONFLICT,
      });
    }
    return transfer;
  }

  private async requirePendingTransferById(transferId: string) {
    const transfer = await this.ticketsRepository.findTransferById(transferId);
    if (!transfer) {
      throw new NotFoundException('Transfer not found');
    }
    if (transfer.status !== 'pending') {
      throw new AppException({
        code: ERROR_CODES.TRANSFER_NOT_PENDING,
        message: 'Transfer is no longer pending',
        status: HttpStatus.CONFLICT,
      });
    }
    return transfer;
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
