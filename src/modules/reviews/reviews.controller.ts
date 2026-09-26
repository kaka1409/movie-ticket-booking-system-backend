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
import { CurrentUser } from 'src/common/decorators/current-user';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsDto } from './dto/get-reviews.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsService } from './reviews.service';

type AuthenticatedUser = { id: string };

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('filters')
  getFilters() {
    return new SuccessResponse(this.reviewsService.getFilters());
  }

  @Get()
  async getReviewsByMovieSlug(@Query() query: GetReviewsDto) {
    const result = await this.reviewsService.getReviewsByMovieSlug(query);
    return new SuccessResponse(result);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async createReview(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CreateReviewDto,
  ) {
    const review = await this.reviewsService.createReview(user.id, input);
    return new SuccessResponse(review);
  }

  @Patch(':reviewId')
  @UseGuards(JwtAuthGuard)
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
  @UseGuards(JwtAuthGuard)
  async deleteReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId', new ParseUUIDPipe()) reviewId: string,
  ) {
    const result = await this.reviewsService.deleteReview(user.id, reviewId);
    return new SuccessResponse(result);
  }
}
