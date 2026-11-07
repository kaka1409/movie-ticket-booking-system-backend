import { Module } from '@nestjs/common';
import { AdminTransactionsController } from './controllers/admin-transactions.controller';
import { BookingsController } from './controllers/bookings.controller';
import { BookingsService } from './bookings.service';
import { BookingsRepository } from './bookings.repository';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SeatsModule } from '../seats/seats.module';
import { TicketsModule } from '../tickets/tickets.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [
    SeatsModule,
    TicketsModule,
    NotificationsModule,
    AdminReadAuthModule,
  ],
  controllers: [BookingsController, AdminTransactionsController],
  providers: [BookingsService, BookingsRepository, ReadAuthGuard],
  exports: [BookingsService],
})
export class BookingsModule {}
