import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { FoodService } from '../food.service';
import { GetFoodItemsDto } from '../dto/get-food-items.dto';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';

@ApiTags('Food')
@UseInterceptors(CacheInterceptor)
@Controller()
export class FoodController {
  constructor(private readonly foodService: FoodService) {}

  // ─── Public reads ─────────────────────────────────────────────

  @Get('food-items')
  @Public()
  @Cache(1800, 'food:items')
  @ApiOperation({ summary: 'List food items (snack step)' })
  @ApiResponse({ status: 200, description: 'Returns food items' })
  async getAllFoodItems(@Query() query: GetFoodItemsDto) {
    const items = await this.foodService.getAllFoodItems(query);
    return new SuccessResponse(items);
  }

  @Get('food-categories')
  @Public()
  @Cache(1800, 'food:categories')
  @ApiOperation({ summary: 'List food categories with labels' })
  @ApiResponse({ status: 200, description: 'Returns category id/label list' })
  async getAllFoodCategories(@Query() query: LangQueryDto) {
    const categories = await this.foodService.getAllFoodCategories(
      resolveLocale(query.lang),
    );
    return new SuccessResponse(categories);
  }
}
