import { Module } from '@nestjs/common';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SeatsModule } from '../seats/seats.module';
import { TicketsController } from './tickets.controller';
import { TicketsRepository } from './tickets.repository';
import { TicketsService } from './services/tickets.service';
import { TicketQrService } from './services/ticket-qr.service';
import { TicketTransferService } from './services/ticket-transfer.service';
import { TicketModifyService } from './services/ticket-modify.service';
import { TicketRefundService } from './services/ticket-refund.service';

/**
 * Tickets — the entitlement half of paid bookings.
 *
 * Dependency direction is one-way: PaymentsModule imports TicketsModule (to
 * issue on pay success), never the reverse. When a modification needs to
 * write a Payment/Refund row, TicketModifyService does it through Prisma
 * directly instead of importing PaymentsModule — a two-way module import is
 * a cycle Nest cannot resolve, while a shared-table write keeps the boundary
 * explicit (documented on the methods that do it).
 */
@Module({
  imports: [SeatsModule],
  controllers: [TicketsController],
  providers: [
    TicketsRepository,
    TicketsService,
    TicketQrService,
    TicketTransferService,
    TicketModifyService,
    TicketRefundService,
    ReadAuthGuard,
  ],
  exports: [TicketsService],
})
export class TicketsModule {}
