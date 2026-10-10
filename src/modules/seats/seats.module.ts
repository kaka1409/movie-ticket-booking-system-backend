import { Module } from '@nestjs/common';
import { SeatsController } from './seats.controller';
import { SeatsService } from './seats.service';
import { SeatHoldsController } from './seat-holds.controller';
import { SeatHoldsService } from './seat-holds.service';
import { OptionalReadAuthGuard } from 'src/common/guards/optional-read-auth.guard';
import { KeyedMutex } from './keyed-mutex';

@Module({
  controllers: [SeatsController, SeatHoldsController],
  providers: [
    SeatsService,
    SeatHoldsService,
    OptionalReadAuthGuard,
    KeyedMutex,
  ],
  exports: [SeatsService, SeatHoldsService],
})
export class SeatsModule {}
