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
import { AgeRatingsService } from '../age-ratings.service';
import { CreateAgeRatingDto } from '../dto/create-age-rating.dto';
import { UpdateAgeRatingDto } from '../dto/update-age-rating.dto';

/** Admin age-rating management — the whole surface lives under `/admin/age-ratings`. */
@ApiTags('Admin Age Ratings')
@UseInterceptors(CacheInterceptor)
@Controller('admin/age-ratings')
export class AdminAgeRatingsController {
  constructor(private readonly ageRatingsService: AgeRatingsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: all age ratings incl. inactive + movie usage',
  })
  @ApiResponse({ status: 200, description: 'Admin age rating table' })
  async getAdminAgeRatings() {
    const ageRatings = await this.ageRatingsService.getAdminAgeRatings();
    return new SuccessResponse(ageRatings);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create an age rating' })
  @ApiBody({ type: CreateAgeRatingDto })
  @ApiResponse({ status: 201, description: 'Age rating created' })
  async createAgeRating(@Body() dto: CreateAgeRatingDto) {
    const ageRating = await this.ageRatingsService.createAgeRating(dto);
    return new SuccessResponse(ageRating);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: edit an age rating / toggle isActive' })
  @ApiResponse({ status: 200, description: 'Age rating updated' })
  @ApiResponse({ status: 404, description: 'Age rating not found' })
  async updateAgeRating(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAgeRatingDto,
  ) {
    const ageRating = await this.ageRatingsService.updateAgeRating(id, dto);
    return new SuccessResponse(ageRating);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced age rating' })
  @ApiResponse({ status: 200, description: 'Age rating deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (movies exist)' })
  async deleteAgeRating(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.ageRatingsService.deleteAgeRating(id);
    return new SuccessResponse(result);
  }
}
