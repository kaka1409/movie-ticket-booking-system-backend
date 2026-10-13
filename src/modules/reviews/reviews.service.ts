import {
  BadRequestException,
  ForbiddenException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsDto } from './dto/get-reviews.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsRepository } from './reviews.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import { ReviewResponseSchema } from './dto/review.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

const REVIEW_FILTERS = [
  { key: 'recent', label: { en: 'Recent', vn: 'Gần đây' } },
  { key: 'highest', label: { en: 'Highest Rated', vn: 'Đánh giá cao nhất' } },
  { key: 'lowest', label: { en: 'Lowest Rated', vn: 'Đánh giá thấp nhất' } },
] as const;

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviewsRepository: ReviewsRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  getReviewSortOptions(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    return REVIEW_FILTERS.map((filter) => ({
      key: filter.key,
      label: filter.label[locale],
    }));
  }

  async getReviewsByMovieSlug(query: GetReviewsDto) {
    const movie = await this.reviewsRepository.getMovieIdBySlug(
      query.movieSlug,
    );
    if (!movie) {
      throw new NotFoundException(
        `Movie with slug ${query.movieSlug} not found`,
      );
    }

    const [reviews, total, [aggregate, groupedRatings]] = await Promise.all([
      this.reviewsRepository.getReviewsByMovieId(
        movie.id,
        query.skip,
        query.limit,
        query.sort,
      ),
      this.reviewsRepository.countReviewsByMovieId(movie.id),
      this.reviewsRepository.getReviewRatingSummaryByMovieId(movie.id),
    ]);

    const countByRating = new Map(
      groupedRatings.map((item) => [item.rating, item._count]),
    );

    return {
      reviews: reviews.map((review) => ReviewResponseSchema.parse(review)),
      total,
      ratingSummary: {
        average: Number(aggregate._avg.rating ?? 0),
        total: aggregate._count,
        ratingSummary: [5, 4, 3, 2, 1].map((stars) => ({
          stars,
          count: countByRating.get(stars) ?? 0,
        })),
      },
    };
  }

  async createReview(userId: string, input: CreateReviewDto) {
    const movie = await this.reviewsRepository.getMovieIdBySlug(
      input.movieSlug,
    );
    if (!movie) {
      throw new NotFoundException(
        `Movie with slug ${input.movieSlug} not found`,
      );
    }

    let review: Awaited<ReturnType<ReviewsRepository['createReview']>>;
    try {
      review = await this.reviewsRepository.createReview({
        userId,
        movieId: movie.id,
        rating: input.rating,
        comment: input.comment,
      });
    } catch (error) {
      if (this.isDuplicateReviewError(error)) {
        throw new AppException({
          code: ERROR_CODES.ALREADY_REVIEWED,
          message: 'You have already reviewed this movie',
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }

    await this.invalidateMovieCache();
    return ReviewResponseSchema.parse(review);
  }

  async updateReview(userId: string, reviewId: string, input: UpdateReviewDto) {
    if (input.rating === undefined && input.comment === undefined) {
      throw new BadRequestException('Provide a rating or comment to update');
    }

    await this.getOwnedReview(userId, reviewId);
    const review = await this.reviewsRepository.updateReviewById(
      reviewId,
      input,
    );
    await this.invalidateMovieCache();
    return ReviewResponseSchema.parse(review);
  }

  async deleteReview(userId: string, reviewId: string) {
    await this.getOwnedReview(userId, reviewId);
    await this.reviewsRepository.deleteReviewById(reviewId);
    await this.invalidateMovieCache();
    return { id: reviewId, deleted: true };
  }

  /**
   * Reviews change the aggregates a visitor sees next to a movie, so every
   * cached movie response is dropped.
   *
   * Honest caveat: `movie.rating` is still a stored column that no code
   * recomputes from reviews, so today this is a no-op in practice — it keeps
   * the cache correct the moment rating aggregation is added, and it is the
   * pattern to copy for any future write that touches cached reads
   * (e.g. admin movie/showtime editing).
   */
  private async invalidateMovieCache(): Promise<void> {
    await this.cacheInvalidation.invalidateNamespaces('movies');
  }

  private async getOwnedReview(userId: string, reviewId: string) {
    const review = await this.reviewsRepository.getReviewById(reviewId);
    if (!review) throw new NotFoundException('Review not found');
    if (review.userId !== userId) {
      throw new ForbiddenException('You can only manage your own reviews');
    }
    return review;
  }

  private isDuplicateReviewError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
