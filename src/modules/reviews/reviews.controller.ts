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
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user';
import { Public } from 'src/common/decorators/public';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsDto } from './dto/get-reviews.dto';
import { GetMyReviewsDto } from './dto/get-my-reviews.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsService } from './reviews.service';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('filters')
  @Public()
  @ApiOperation({ summary: 'Get review filter and sort options' })
  @ApiResponse({
    status: 200,
    description: 'Returns available filter options for sorting reviews',
  })
  getReviewSortOptions(@Query() query: LangQueryDto) {
    return new SuccessResponse(
      this.reviewsService.getReviewSortOptions(resolveLocale(query.lang)),
    );
  }

  @Get('me')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: "Get current user's reviews with movie cards" })
  @ApiResponse({ status: 200, description: 'Own reviews newest/paginated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyReviews(
    @Query() query: GetMyReviewsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.reviewsService.getMyReviews(user.id, query);
    return new SuccessResponse(result);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Get paginated reviews for a movie' })
  @ApiResponse({
    status: 200,
    description: 'Returns reviews list and rating breakdown summary',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getReviewsByMovieSlug(@Query() query: GetReviewsDto) {
    const result = await this.reviewsService.getReviewsByMovieSlug(query);
    return new SuccessResponse(result);
  }

  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new movie review' })
  @ApiResponse({ status: 201, description: 'Review submitted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  @ApiResponse({
    status: 409,
    description: 'User has already reviewed this movie',
  })
  async createReview(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CreateReviewDto,
  ) {
    const review = await this.reviewsService.createReview(user.id, input);
    return new SuccessResponse(review);
  }

  @Patch(':reviewId')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update an existing review' })
  @ApiParam({
    name: 'reviewId',
    description: 'UUID of the review to update',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @ApiResponse({ status: 200, description: 'Review updated successfully' })
  @ApiResponse({ status: 400, description: 'Missing rating or comment' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Cannot update other users review',
  })
  @ApiResponse({ status: 404, description: 'Review not found' })
  async updateReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
    @Body() input: UpdateReviewDto,
  ) {
    const review = await this.reviewsService.updateReview(
      user.id,
      reviewId,
      input,
    );
    return new SuccessResponse(review);
  }

  @Delete(':reviewId')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete a review' })
  @ApiParam({
    name: 'reviewId',
    description: 'UUID of the review to delete',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @ApiResponse({ status: 200, description: 'Review deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Cannot delete other users review',
  })
  @ApiResponse({ status: 404, description: 'Review not found' })
  async deleteReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
  ) {
    const result = await this.reviewsService.deleteReview(user.id, reviewId);
    return new SuccessResponse(result);
  }
}
