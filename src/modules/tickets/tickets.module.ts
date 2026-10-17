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

/** Tickets = entitlement half of paid bookings. One-way deps: Payments→Tickets only; all transfer/modify/refund writes go through TicketsRepository (no Prisma injection, so no 2-way import cycle). */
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
