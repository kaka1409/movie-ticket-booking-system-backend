import { Module } from '@nestjs/common';
import { SeatsController } from './seats.controller';
import { SeatsService } from './services/seats.service';
import { SeatHoldsController } from './seat-holds.controller';
import { SeatHoldsService } from './services/seat-holds.service';
import { SeatsRepository } from './seats.repository';
import { OptionalReadAuthGuard } from 'src/common/guards/optional-read-auth.guard';
import { KeyedMutex } from './keyed-mutex';

@Module({
  controllers: [SeatsController, SeatHoldsController],
  providers: [
    SeatsService,
    SeatHoldsService,
    SeatsRepository,
    OptionalReadAuthGuard,
    KeyedMutex,
  ],
  exports: [SeatsService, SeatHoldsService],
})
export class SeatsModule {}
