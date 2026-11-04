import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { BookingsRepository } from './bookings.repository';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SeatsModule } from '../seats/seats.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [SeatsModule, NotificationsModule],
  controllers: [BookingsController],
  providers: [BookingsService, BookingsRepository, ReadAuthGuard],
  exports: [BookingsService],
})
export class BookingsModule {}
