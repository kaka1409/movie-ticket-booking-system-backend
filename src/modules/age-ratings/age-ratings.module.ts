import { Module } from '@nestjs/common';
import { AgeRatingsController } from './age-ratings.controller';
import { AgeRatingsService } from './age-ratings.service';

@Module({
  controllers: [AgeRatingsController],
  providers: [AgeRatingsService],
  exports: [AgeRatingsService],
})
export class AgeRatingsModule {}
