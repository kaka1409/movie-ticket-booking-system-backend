import { Module } from '@nestjs/common';
import { FoodController } from './food.controller';
import { FoodRepository } from './food.repository';
import { FoodService } from './food.service';
import { CacheModule } from 'src/common/cache/cache.module';

@Module({
  imports: [CacheModule],
  controllers: [FoodController],
  providers: [FoodRepository, FoodService],
})
export class FoodModule {}
