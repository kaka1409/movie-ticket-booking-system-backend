import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { TicketsService } from './tickets.service';
import { getShowtimeStart } from '../mappers/ticket.mapper';

/**
 * Ticket transfer — moving the entitlement without rewriting who paid.
 *
 * The safety invariant: at most one usable QR exists per ticket. Opening a
 * transfer sets `revokedAt` immediately, so neither the sender's old QR nor
 * any copy of it scans while the transfer is pending. Accept/decline/cancel
 * clears `revokedAt`, re-arming exactly one QR under the (possibly new) owner.
 */
@Injectable()
export class TicketTransferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ticketsService: TicketsService,
  ) {}

  /** Open a transfer — kills the QR until the recipient decides. */
  async create(ticketId: string, senderId: string, dto: CreateTransferDto) {
    const ticket = await this.ticketsService.requireActiveOwned(
      ticketId,
      senderId,
    );
    this.requireMutationWindow(ticket.booking.showtime);

    const seatIds = [...new Set(dto.seatIds)];
    const ownedSeatIds = new Set(ticket.booking.seats.map((row) => row.seatId));
    if (!seatIds.every((id) => ownedSeatIds.has(id))) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Some seats do not belong to this ticket',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    // A seat already promised to someone else cannot be promised twice.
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

    const recipient = await this.resolveRecipient(dto);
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
      // QR dies now — the sender cannot check in after giving the ticket away.
      await tx.ticket.update({
        where: { id: ticketId },
        data: { revokedAt: now },
      });
      return created;
    });

    return {
      id: transfer.id,
      status: transfer.status,
      recipientId: transfer.recipientId,
      seatIds: [...transfer.transferredSeats],
      transferSnacks: transfer.transferSnacks,
      createdAt: transfer.createdAt.toISOString(),
    };
  }

  /** Sender takes it back — QR re-arms under the sender. */
  async cancel(ticketId: string, senderId: string) {
    // Guard only — the return row is unused, the throw is the point.
    await this.ticketsService.requireActiveOwned(ticketId, senderId);
    const transfer = await this.requirePending(ticketId);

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

    return { id: transfer.id, status: 'cancelled' };
  }

  /** Recipient accepts — ownership moves, QR re-arms under the new holder. */
  async accept(transferId: string, recipientId: string) {
    const transfer = await this.requirePendingById(transferId);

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

    return { id: transfer.id, status: 'accepted' };
  }

  /** Recipient declines — ticket stays with the sender, QR re-arms. */
  async decline(transferId: string, recipientId: string) {
    const transfer = await this.requirePendingById(transferId);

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

    return { id: transfer.id, status: 'declined' };
  }

  /**
   * Same 1-hour rule as cancel/modify: past it the cinema is committed to
   * the room and the entitlement is no longer movable. Measured from showtime
   * *start* — an end-based cutoff would allow transfers mid-screening.
   */
  private requireMutationWindow(showtime: { date: Date; startTime: Date }) {
    const cutoff =
      getShowtimeStart(showtime).getTime() - CANCELLATION_WINDOW_SECONDS * 1000;
    if (Date.now() >= cutoff) {
      throw new AppException({
        code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
        message:
          'Ticket can no longer be transferred (inside 1 hour of showtime)',
        status: HttpStatus.CONFLICT,
      });
    }
  }

  /** Recipient must be a real user — a ticket cannot be sent into the void. */
  private async resolveRecipient(dto: CreateTransferDto) {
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

  private async requirePending(ticketId: string) {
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

  private async requirePendingById(transferId: string) {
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
