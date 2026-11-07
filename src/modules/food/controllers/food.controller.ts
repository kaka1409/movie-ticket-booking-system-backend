import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { FoodService } from './food.service';
import { GetFoodItemsDto } from './dto/get-food-items.dto';
import { CreateFoodItemDto } from './dto/create-food-item.dto';
import { UpdateFoodItemDto } from './dto/update-food-item.dto';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';

@ApiTags('Food')
@UseInterceptors(CacheInterceptor)
@Controller()
export class FoodController {
  constructor(private readonly foodService: FoodService) {}

  // ─── Admin management ─────────────────────────────────────────

  @Get('food-items/admin')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: all food items incl. inactive + usage counts',
  })
  @ApiResponse({ status: 200, description: 'Admin food item table' })
  async getAdminFoodItems() {
    const items = await this.foodService.getAdminFoodItems();
    return new SuccessResponse(items);
  }

  @Post('food-items')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a food item' })
  @ApiBody({ type: CreateFoodItemDto })
  @ApiResponse({ status: 201, description: 'Food item created' })
  async createFoodItem(@Body() dto: CreateFoodItemDto) {
    const item = await this.foodService.createFoodItem(dto);
    return new SuccessResponse(item);
  }

  @Patch('food-items/:id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: edit a food item / toggle isActive' })
  @ApiResponse({ status: 200, description: 'Food item updated' })
  @ApiResponse({ status: 404, description: 'Food item not found' })
  async updateFoodItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFoodItemDto,
  ) {
    const item = await this.foodService.updateFoodItem(id, dto);
    return new SuccessResponse(item);
  }

  @Delete('food-items/:id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced food item' })
  @ApiResponse({ status: 200, description: 'Food item deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (booking history)' })
  async deleteFoodItem(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.foodService.deleteFoodItem(id);
    return new SuccessResponse(result);
  }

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
