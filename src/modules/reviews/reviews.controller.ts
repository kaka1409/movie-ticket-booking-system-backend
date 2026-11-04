import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
  UseInterceptors,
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
import { Roles } from 'src/common/decorators/roles.decorator';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { CreateReviewDto } from './dto/create-review.dto';
import { CreateReviewVoteDto } from './dto/create-review-vote.dto';
import { GetReviewsDto } from './dto/get-reviews.dto';
import { GetMyReviewsDto } from './dto/get-my-reviews.dto';
import { GetReviewVotesDto } from './dto/get-review-votes.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsService } from './reviews.service';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';

@ApiTags('Reviews')
@UseInterceptors(CacheInterceptor)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('filters')
  @Cache(3600, 'reviews:filters')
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

  @Get('votes')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: "Votes the caller cast on one movie's reviews",
  })
  @ApiResponse({
    status: 200,
    description: 'One entry per review the caller voted on',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getMyReviewVotes(
    @Query() query: GetReviewVotesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.reviewsService.getMyReviewVotes(
      user.id,
      query.movieSlug,
    );
    return new SuccessResponse(result);
  }

  @Get()
  @Cache(60, 'reviews:by-movie')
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

  @Put(':reviewId/vote')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Vote a review up or down (switch = overwrite)' })
  @ApiParam({ name: 'reviewId', description: 'UUID of the review being voted' })
  @ApiResponse({ status: 200, description: 'Tallies after the vote' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Cannot vote on your own review' })
  @ApiResponse({ status: 404, description: 'Review not found' })
  async voteReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
    @Body() input: CreateReviewVoteDto,
  ) {
    const state = await this.reviewsService.voteReview(
      user.id,
      reviewId,
      input.value,
    );
    return new SuccessResponse(state);
  }

  @Delete(':reviewId/vote')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: "Remove the caller's vote from a review" })
  @ApiParam({ name: 'reviewId', description: 'UUID of the voted review' })
  @ApiResponse({ status: 200, description: 'Tallies after clearing the vote' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Cannot vote on your own review' })
  @ApiResponse({ status: 404, description: 'Review not found' })
  async clearReviewVote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
  ) {
    const state = await this.reviewsService.clearReviewVote(user.id, reviewId);
    return new SuccessResponse(state);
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
  @ApiOperation({
    summary:
      'Delete a review (owner = hard delete; ADMIN on someone else = soft delete)',
  })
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
    const result = await this.reviewsService.deleteReview(
      user.id,
      reviewId,
      user.role,
    );
    return new SuccessResponse(result);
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
