import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetMyReviewsDto } from '../dto/get-my-reviews.dto';
import { AdminGetReviewsDto } from '../dto/admin-get-reviews.dto';
import { ReviewsService } from '../reviews.service';

/** Admin review moderation — the whole surface lives under `/admin/reviews`. */
@ApiTags('Admin Reviews')
@UseInterceptors(CacheInterceptor)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('deleted')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Admin: moderation queue of soft-deleted reviews' })
  @ApiResponse({
    status: 200,
    description: 'Moderation queue with movie cards',
  })
  async getModerationQueue(@Query() query: GetMyReviewsDto) {
    const result = await this.reviewsService.getModerationQueue(query);
    return new SuccessResponse(result);
  }

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Admin: review table with author/movie/rating/status filters',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated admin review table with author cards',
  })
  async getAdminReviews(@Query() query: AdminGetReviewsDto) {
    const { reviews, pagination } =
      await this.reviewsService.getAdminReviews(query);
    return new SuccessResponse({ reviews }, pagination);
  }

  @Patch(':reviewId/restore')
  @Roles('ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Admin: restore a soft-deleted review' })
  @ApiParam({ name: 'reviewId', description: 'UUID of the review' })
  @ApiResponse({ status: 200, description: 'Review restored' })
  @ApiResponse({ status: 404, description: 'Review not found' })
  @ApiResponse({ status: 409, description: 'Not soft-deleted' })
  async restoreReview(
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
  ) {
    const review = await this.reviewsService.restoreReview(reviewId);
    return new SuccessResponse(review);
  }
}
