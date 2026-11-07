import { Module } from '@nestjs/common';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SeatsModule } from '../seats/seats.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TicketsController } from './controllers/tickets.controller';
import { CheckinController } from './controllers/checkin.controller';
import { AdminTicketsController } from './controllers/admin-tickets.controller';
import { TicketsRepository } from './tickets.repository';
import { TicketsService } from './services/tickets.service';
import { TicketQrService } from './services/ticket-qr.service';
import { TicketTransferService } from './services/ticket-transfer.service';
import { TicketModifyService } from './services/ticket-modify.service';
import { TicketRefundService } from './services/ticket-refund.service';
import { TicketCheckinService } from './services/ticket-checkin.service';

/** Tickets = entitlement half of paid bookings. One-way deps: Payments→Tickets only; all transfer/modify/refund writes go through TicketsRepository (no Prisma injection, so no 2-way import cycle). */
@Module({
  imports: [SeatsModule, NotificationsModule],
  controllers: [TicketsController, CheckinController, AdminTicketsController],
  providers: [
    TicketsRepository,
    TicketsService,
    TicketQrService,
    TicketTransferService,
    TicketModifyService,
    TicketRefundService,
    TicketCheckinService,
    ReadAuthGuard,
  ],
  exports: [TicketsService, TicketRefundService, TicketCheckinService],
})
export class TicketsModule {}
