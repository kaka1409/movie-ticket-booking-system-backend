import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { TicketsRepository } from '../tickets.repository';
import { TicketsService } from './tickets.service';
import { requireModificationWindow } from '../ticket-mutation-window';
import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from '../schemas/transfer.response.schema';

/** Transfer moves entitlement, not payer. Invariant: ≤1 usable QR — open sets revokedAt (old QR dead while pending); accept/decline/cancel clears it, re-arming one QR under (new) owner. */
@Injectable()
export class TicketTransferService {
  constructor(
    private readonly ticketsRepository: TicketsRepository,
    private readonly ticketsService: TicketsService,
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

    const overlapping =
      await this.ticketsRepository.findOverlappingPendingTransfer(
        ticketId,
        seatIds,
      );
    if (overlapping) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: 'Some seats are already in a pending transfer',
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
    const transfer = await this.ticketsRepository.withTransaction(
      async (tx) => {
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
      },
    );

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

    return TransferDecisionResponseSchema.parse({
      id: transfer.id,
      status: 'declined',
    });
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
}
