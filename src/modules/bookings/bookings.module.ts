import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { SeatHoldsController } from './seat-holds.controller';
import { SeatHoldsService } from './seat-holds.service';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';

@Module({
  controllers: [BookingsController, SeatHoldsController],
  providers: [BookingsService, SeatHoldsService, ReadAuthGuard],
  exports: [BookingsService],
})
export class BookingsModule {}
