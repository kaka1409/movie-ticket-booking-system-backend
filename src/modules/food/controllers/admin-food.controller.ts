import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { FoodService } from '../food.service';
import { CreateFoodItemDto } from '../dto/create-food-item.dto';
import { UpdateFoodItemDto } from '../dto/update-food-item.dto';

/** Admin food-item management — the whole surface lives under `/admin/food-items`. */
@ApiTags('Admin Food')
@UseInterceptors(CacheInterceptor)
@Controller('admin/food-items')
export class AdminFoodController {
  constructor(private readonly foodService: FoodService) {}

  @Get()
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

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a food item' })
  @ApiBody({ type: CreateFoodItemDto })
  @ApiResponse({ status: 201, description: 'Food item created' })
  async createFoodItem(@Body() dto: CreateFoodItemDto) {
    const item = await this.foodService.createFoodItem(dto);
    return new SuccessResponse(item);
  }

  @Patch(':id')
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

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced food item' })
  @ApiResponse({ status: 200, description: 'Food item deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (booking history)' })
  async deleteFoodItem(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.foodService.deleteFoodItem(id);
    return new SuccessResponse(result);
  }
}
