import {
  BadRequestException,
  ForbiddenException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsDto } from './dto/get-reviews.dto';
import { GetMyReviewsDto } from './dto/get-my-reviews.dto';
import { AdminGetReviewsDto } from './dto/admin-get-reviews.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsRepository } from './reviews.repository';
import { MoviesService } from 'src/modules/movies/movies.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import { NotificationsService } from 'src/modules/notifications/notifications.service';
import { ReviewResponseSchema } from './schemas/review.response.schema';
import { makeMyReviewSchema } from './schemas/my-review.response.schema';
import { makeModerationReviewSchema } from './schemas/moderation-review.response.schema';
import { makeAdminReviewSchema } from './schemas/admin-review.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { ReviewVoteValue } from 'src/generated/prisma/client';
import type { Prisma } from 'src/generated/prisma/client';
import type { ReviewVoteState } from './interfaces/review-vote-state.interface';
import type { SupportedLocale } from 'src/common/utils/locale';

const REVIEW_FILTERS = [
  { key: 'recent', label: { en: 'Recent', vn: 'Gần đây' } },
  { key: 'helpful', label: { en: 'Most Helpful', vn: 'Hữu ích nhất' } },
  { key: 'highest', label: { en: 'Highest Rated', vn: 'Đánh giá cao nhất' } },
  { key: 'lowest', label: { en: 'Lowest Rated', vn: 'Đánh giá thấp nhất' } },
] as const;

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    private readonly reviewsRepository: ReviewsRepository,
    private readonly moviesService: MoviesService,
    private readonly cacheInvalidation: CacheInvalidationService,
    private readonly notificationsService: NotificationsService,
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
        // 10 buckets, highest first — one per point of the 1–10 scale.
        ratingSummary: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((stars) => ({
          stars,
          count: countByRating.get(stars) ?? 0,
        })),
      },
    };
  }

  async getMyReviews(userId: string, query: GetMyReviewsDto) {
    const locale = resolveLocale(query.lang);
    const [reviews, total] = await Promise.all([
      this.reviewsRepository.getReviewsByUserId(
        userId,
        query.skip,
        query.limit,
        query.sort,
      ),
      this.reviewsRepository.countReviewsByUserId(userId),
    ]);

    return {
      reviews: reviews.map((review) =>
        makeMyReviewSchema(locale).parse(review),
      ),
      total,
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
      review = await this.reviewsRepository.withTransaction(async (client) => {
        const created = await this.reviewsRepository.createReview(client, {
          userId,
          movieId: movie.id,
          rating: input.rating,
          comment: input.comment,
        });
        // Same transaction: the score never disagrees with the review list.
        await this.moviesService.refreshRating(movie.id, client);
        return created;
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

    await this.invalidateReviewAggregates();
    this.logger.log(
      `review created: user=${userId} movieSlug=${input.movieSlug} rating=${input.rating}`,
    );
    return ReviewResponseSchema.parse(review);
  }

  async updateReview(userId: string, reviewId: string, input: UpdateReviewDto) {
    if (input.rating === undefined && input.comment === undefined) {
      throw new BadRequestException('Provide a rating or comment to update');
    }

    const owned = await this.getOwnedReview(userId, reviewId);
    const review = await this.reviewsRepository.withTransaction(
      async (client) => {
        const updated = await this.reviewsRepository.updateReviewById(
          client,
          reviewId,
          input,
        );
        await this.moviesService.refreshRating(owned.movieId, client);
        return updated;
      },
    );
    await this.invalidateReviewAggregates();
    this.logger.log(
      `review updated: user=${userId} reviewId=${reviewId} rating=${input.rating ?? 'unchanged'}`,
    );
    return ReviewResponseSchema.parse(review);
  }

  /**
   * Owner delete is a hard delete; an admin deleting someone else's review is
   * a soft delete so the moderation trail (and restore) survives. Only the
   * moderation path notifies the author.
   */
  async deleteReview(userId: string, reviewId: string, requesterRole?: string) {
    const review =
      await this.reviewsRepository.getReviewByIdIncludingDeleted(reviewId);
    if (!review) throw new NotFoundException('Review not found');

    const isModeration = review.userId !== userId;
    await this.reviewsRepository.withTransaction(async (client) => {
      if (!isModeration) {
        // Owner path: hard delete (schema says owner deletes stay hard).
        await this.reviewsRepository.deleteReviewById(client, reviewId);
        this.logger.log(`review deleted: user=${userId} reviewId=${reviewId}`);
      } else if (requesterRole === 'ADMIN') {
        // Moderation path: soft delete so the trail (and restore) survive.
        await this.reviewsRepository.softDeleteReviewById(
          client,
          reviewId,
          new Date(),
        );
        this.logger.warn(
          `review moderated: admin=${userId} reviewId=${reviewId} owner=${review.userId}`,
        );
      } else {
        throw new ForbiddenException('You can only manage your own reviews');
      }

      await this.moviesService.refreshRating(review.movieId, client);
    });

    await this.invalidateReviewAggregates();
    // Only moderation is news to the owner: deleting your own review is not.
    if (isModeration) {
      void this.notificationsService.notifyReviewRemoved({
        userId: review.userId,
        movieTitle: review.movie.title,
        movieSlug: review.movie.slug,
      });
    }
    return { id: reviewId, deleted: true };
  }

  /** Admin moderation: list soft-deleted reviews (restorable). */
  async getModerationQueue(query: GetMyReviewsDto) {
    const locale = resolveLocale(query.lang);
    const [reviews, total] = await Promise.all([
      this.reviewsRepository.getDeletedReviews(query.skip, query.limit),
      this.reviewsRepository.countDeletedReviews(),
    ]);

    return {
      reviews: reviews.map((review) =>
        makeModerationReviewSchema(locale).parse(review),
      ),
      total,
    };
  }

  /**
   * Admin review table: every review (live + soft-deleted) with author and
   * movie cards. `status` narrows the deletedAt column; `search` fans out over
   * author name/email, movie title and comment in one OR clause.
   */
  async getAdminReviews(query: AdminGetReviewsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();

    const where: Prisma.ReviewWhereInput = {
      ...(query.status === 'live'
        ? { deletedAt: null }
        : query.status === 'deleted'
          ? { deletedAt: { not: null } }
          : {}),
      ...(query.rating !== undefined ? { rating: query.rating } : {}),
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.movieSlug ? { movie: { slug: query.movieSlug } } : {}),
      ...(search
        ? {
            OR: [
              {
                user: {
                  fullname: { contains: search, mode: 'insensitive' },
                },
              },
              { user: { email: { contains: search, mode: 'insensitive' } } },
              { movie: { title: { contains: search, mode: 'insensitive' } } },
              { comment: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [reviews, total] = await Promise.all([
      this.reviewsRepository.getAdminReviews({
        where,
        skip: (page - 1) * limit,
        take: limit,
        sort: query.sort ?? 'recent',
        sortBy: query.sortBy,
        dir: query.dir,
      }),
      this.reviewsRepository.countAdminReviews(where),
    ]);

    const locale = resolveLocale(query.lang);
    const totalPages = Math.ceil(total / limit);

    return {
      reviews: reviews.map((review) =>
        makeAdminReviewSchema(locale).parse(review),
      ),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  /** Admin moderation: undelete a soft-deleted review (owner deletes 404 via restore guard). */
  async restoreReview(reviewId: string) {
    const review =
      await this.reviewsRepository.getReviewByIdIncludingDeleted(reviewId);
    if (!review) throw new NotFoundException('Review not found');

    await this.reviewsRepository.withTransaction(async (client) => {
      const { count } = await this.reviewsRepository.restoreReviewById(
        client,
        reviewId,
      );
      if (count === 0) {
        throw new AppException({
          code: ERROR_CODES.INVALID_STATE,
          message: 'Review is not soft-deleted — nothing to restore',
          status: HttpStatus.CONFLICT,
        });
      }

      await this.moviesService.refreshRating(review.movieId, client);
    });

    await this.invalidateReviewAggregates();
    this.logger.warn(
      `review restored: reviewId=${reviewId} owner=${review.userId}`,
    );

    void this.notificationsService.notifyReviewRestored({
      userId: review.userId,
      movieTitle: review.movie.title,
      movieSlug: review.movie.slug,
    });

    const restored =
      await this.reviewsRepository.getReviewByIdIncludingDeleted(reviewId);
    return ReviewResponseSchema.parse(restored);
  }

  /** Votes the caller already cast on this movie's live reviews (every list page). */
  async getMyReviewVotes(userId: string, movieSlug: string) {
    const movie = await this.reviewsRepository.getMovieIdBySlug(movieSlug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${movieSlug} not found`);
    }

    const votes = await this.reviewsRepository.getVotesByUserAndMovie(
      userId,
      movie.id,
    );
    return { votes };
  }

  /** Sets the caller's vote to an explicit side (see `ReviewVoteState`). */
  async voteReview(
    userId: string,
    reviewId: string,
    value: ReviewVoteValue,
  ): Promise<ReviewVoteState> {
    await this.requireVotableReview(userId, reviewId);

    const counts = await this.reviewsRepository.withTransaction(
      async (client) => {
        await this.reviewsRepository.setReviewVote(client, {
          reviewId,
          userId,
          value,
        });
        return this.reviewsRepository.refreshVoteCounts(client, reviewId);
      },
    );

    await this.invalidateReviewLists();
    this.logger.debug(
      `review vote: user=${userId} reviewId=${reviewId} value=${value}`,
    );
    return { reviewId, ...counts, myVote: value };
  }

  /** Removes the caller's vote; repeating it is a no-op (idempotent). */
  async clearReviewVote(
    userId: string,
    reviewId: string,
  ): Promise<ReviewVoteState> {
    await this.requireVotableReview(userId, reviewId);

    const counts = await this.reviewsRepository.withTransaction(
      async (client) => {
        await this.reviewsRepository.deleteReviewVote(client, {
          reviewId,
          userId,
        });
        return this.reviewsRepository.refreshVoteCounts(client, reviewId);
      },
    );

    await this.invalidateReviewLists();
    this.logger.debug(
      `review vote cleared: user=${userId} reviewId=${reviewId}`,
    );
    return { reviewId, ...counts, myVote: null };
  }

  /** A vote needs a live review the caller did not write. */
  private async requireVotableReview(userId: string, reviewId: string) {
    const review = await this.reviewsRepository.getReviewById(reviewId);
    if (!review) throw new NotFoundException('Review not found');
    if (review.userId === userId) {
      throw new AppException({
        code: ERROR_CODES.SELF_VOTE,
        message: 'You cannot vote on your own review',
        status: HttpStatus.FORBIDDEN,
      });
    }
    return review;
  }

  /** Votes only change list tallies — the movie score never moves. */
  private async invalidateReviewLists(): Promise<void> {
    await this.cacheInvalidation.invalidateNamespaces('reviews');
  }

  /** Reviews change their own list + movie aggregates → drop both namespaces. Keep the pattern for future cached-write paths. */
  private async invalidateReviewAggregates(): Promise<void> {
    await this.cacheInvalidation.invalidateNamespaces('reviews', 'movies');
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
