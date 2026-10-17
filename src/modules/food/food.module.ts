import { Module } from '@nestjs/common';
import { FoodController } from './food.controller';
import { FoodService } from './food.service';
import { FoodRepository } from './food.repository';

@Module({
  controllers: [FoodController],
  providers: [FoodService, FoodRepository],
  exports: [FoodService],
})
export class FoodModule {}
