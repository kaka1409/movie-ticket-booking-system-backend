import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { TicketsService } from './tickets.service';
import { requireModificationWindow } from '../ticket-mutation-window';
import {
  TransferDecisionResponseSchema,
  TransferDetailResponseSchema,
} from '../dto/transfer.response.schema';

/** Transfer moves entitlement, not payer. Invariant: ≤1 usable QR — open sets revokedAt (old QR dead while pending); accept/decline/cancel clears it, re-arming one QR under (new) owner. */
@Injectable()
export class TicketTransferService {
  constructor(
    private readonly prisma: PrismaService,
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

    const overlapping = await this.prisma.ticketTransfer.findFirst({
      where: {
        ticketId,
        status: 'pending',
        transferredSeats: { hasSome: seatIds },
      },
      select: { id: true },
    });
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
    const transfer = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ticketTransfer.create({
        data: {
          ticketId,
          senderId,
          recipientId: recipient.id,
          transferredSeats: seatIds,
          transferSnacks: dto.transferSnacks ?? false,
          status: 'pending',
        },
      });
      await tx.ticket.update({
        where: { id: ticketId },
        data: { revokedAt: now },
      });
      return created;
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

    await this.prisma.$transaction([
      this.prisma.ticketTransfer.update({
        where: { id: transfer.id },
        data: { status: 'cancelled' },
      }),
      this.prisma.ticket.update({
        where: { id: ticketId },
        data: { revokedAt: null },
      }),
    ]);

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

    await this.prisma.$transaction([
      this.prisma.ticketTransfer.update({
        where: { id: transfer.id },
        data: { status: 'accepted' },
      }),
      this.prisma.ticket.update({
        where: { id: transfer.ticketId },
        data: { ownerId: recipientId, revokedAt: null },
      }),
    ]);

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

    await this.prisma.$transaction([
      this.prisma.ticketTransfer.update({
        where: { id: transfer.id },
        data: { status: 'declined' },
      }),
      this.prisma.ticket.update({
        where: { id: transfer.ticketId },
        data: { revokedAt: null },
      }),
    ]);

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

    const recipient = await this.prisma.user.findUnique({
      where: dto.recipientId
        ? { id: dto.recipientId }
        : { email: dto.recipientEmail },
      select: { id: true },
    });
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
    const transfer = await this.prisma.ticketTransfer.findFirst({
      where: { ticketId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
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
    const transfer = await this.prisma.ticketTransfer.findUnique({
      where: { id: transferId },
    });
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
