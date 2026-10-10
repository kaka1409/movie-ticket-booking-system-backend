import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { FoodService } from './food.service';
import { GetFoodItemsDto } from './dto/get-food-items.dto';

@ApiTags('Food')
@Public()
@UseInterceptors(CacheInterceptor)
@Controller()
export class FoodController {
  constructor(private readonly foodService: FoodService) {}

  @Get('food-items')
  @Cache(1800, 'food:items')
  @ApiOperation({ summary: 'List food items (snack step)' })
  @ApiResponse({ status: 200, description: 'Returns food items' })
  async getFoodItems(@Query() query: GetFoodItemsDto) {
    const items = await this.foodService.getFoodItems(query);
    return new SuccessResponse(items);
  }

  @Get('food-categories')
  @Cache(1800, 'food:categories')
  @ApiOperation({ summary: 'List food categories with labels' })
  @ApiResponse({ status: 200, description: 'Returns category id/label list' })
  async getFoodCategories() {
    const categories = await this.foodService.getFoodCategories();
    return new SuccessResponse(categories);
  }
}
