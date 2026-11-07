import { Module } from '@nestjs/common';
import { AdminFoodController } from './controllers/admin-food.controller';
import { FoodController } from './controllers/food.controller';
import { FoodRepository } from './food.repository';
import { FoodService } from './food.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [FoodController, AdminFoodController],
  providers: [FoodRepository, FoodService],
})
export class FoodModule {}
