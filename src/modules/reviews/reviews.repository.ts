import { Injectable } from '@nestjs/common';
import { Prisma, ReviewVoteValue } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { ReviewSort } from './types/review-sort.type';
import type { AdminReviewSortField } from './types/admin-review-sort.type';
import type { SortOrder } from 'src/common/types/sort-order.type';
const REVIEW_USER_SELECT = {
  id: true,
  fullname: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Review writes also recompute the movie's effective score (a read followed
   * by a write), so the boundary runs `Serializable`: two simultaneous reviews
   * of the same movie would otherwise each compute an average that misses the
   * other row and the loser would store a stale score. A write conflict
   * (`P2034`) is retried once — the whole unit is idempotent by construction.
   */
  async withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(fn, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (attempt > 0 || !this.isWriteConflict(error)) throw error;
      }
    }
  }

  private isWriteConflict(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2034'
    );
  }

  getMovieIdBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: { id: true },
    });
  }

  getReviewsByMovieId(
    movieId: string,
    skip: number,
    limit: number,
    sort: ReviewSort,
  ) {
    return this.prisma.review.findMany({
      where: { movieId, deletedAt: null },
      skip,
      take: limit,
      orderBy: this.buildReviewOrderBy(sort),
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  countReviewsByMovieId(movieId: string) {
    return this.prisma.review.count({ where: { movieId, deletedAt: null } });
  }

  getReviewsByUserId(
    userId: string,
    skip: number,
    limit: number,
    sort: ReviewSort,
  ) {
    return this.prisma.review.findMany({
      where: { userId, deletedAt: null },
      skip,
      take: limit,
      orderBy: this.buildReviewOrderBy(sort),
      include: {
        movie: {
          select: {
            id: true,
            slug: true,
            title: true,
            posterUrl: true,
            genres: {
              select: { genre: { select: { name: true, nameVi: true } } },
            },
          },
        },
      },
    });
  }

  countReviewsByUserId(userId: string) {
    return this.prisma.review.count({ where: { userId, deletedAt: null } });
  }

  getReviewsByUserIdIncludingDeleted(
    userId: string,
    skip: number,
    limit: number,
    sort: ReviewSort,
  ) {
    return this.prisma.review.findMany({
      where: { userId },
      skip,
      take: limit,
      orderBy: this.buildReviewOrderBy(sort),
      include: {
        movie: {
          select: {
            id: true,
            slug: true,
            title: true,
            posterUrl: true,
            genres: {
              select: { genre: { select: { name: true, nameVi: true } } },
            },
          },
        },
      },
    });
  }

  countReviewsByUserIdIncludingDeleted(userId: string) {
    return this.prisma.review.count({ where: { userId } });
  }

  getReviewRatingSummaryByMovieId(movieId: string) {
    return Promise.all([
      this.prisma.review.aggregate({
        where: { movieId, deletedAt: null },
        _avg: { rating: true },
        _count: true,
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where: { movieId, deletedAt: null },
        _count: true,
      }),
    ]);
  }

  createReview(
    client: DatabaseClient,
    data: {
      userId: string;
      movieId: string;
      rating: number;
      comment: string;
    },
  ) {
    return client.review.create({
      data,
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  /** Owner/auth paths treat a soft-deleted review as gone. */
  getReviewById(id: string) {
    return this.prisma.review.findFirst({
      where: { id, deletedAt: null },
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  /** Admin fetch: soft-deleted rows are visible to moderation. */
  getReviewByIdIncludingDeleted(id: string) {
    return this.prisma.review.findUnique({
      where: { id },
      // The movie is what the moderation notice names and links to.
      include: {
        user: { select: REVIEW_USER_SELECT },
        movie: { select: { title: true, slug: true } },
      },
    });
  }

  updateReviewById(
    client: DatabaseClient,
    id: string,
    data: { rating?: number; comment?: string },
  ) {
    return client.review.update({
      where: { id },
      data,
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  /** Owner path keeps hard delete (schema comment on Review.deletedAt). */
  deleteReviewById(client: DatabaseClient, id: string) {
    return client.review.delete({ where: { id } });
  }

  /** Moderation: stamp deletedAt on a LIVE row; the guard is in the WHERE so a restore race cannot double-stamp. */
  softDeleteReviewById(client: DatabaseClient, id: string, now: Date) {
    return client.review.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: now },
    });
  }

  /** Undelete: only a soft-deleted row counts; owner deletes cannot be restored. */
  restoreReviewById(client: DatabaseClient, id: string) {
    return client.review.updateMany({
      where: { id, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  }

  /** Moderation queue: soft-deleted rows, newest stamp first. */
  getDeletedReviews(skip: number, take: number) {
    return this.prisma.review.findMany({
      where: { deletedAt: { not: null } },
      skip,
      take,
      orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
      include: {
        user: { select: REVIEW_USER_SELECT },
        movie: {
          select: {
            id: true,
            slug: true,
            title: true,
            posterUrl: true,
            genres: {
              select: { genre: { select: { name: true, nameVi: true } } },
            },
          },
        },
      },
    });
  }

  countDeletedReviews() {
    return this.prisma.review.count({ where: { deletedAt: { not: null } } });
  }

  /**
   * Admin table (`GET /reviews/admin`): every review — live and soft-deleted —
   * with the author card moderation needs. `where` is built by the service so
   * the filter surface stays in one place.
   */
  getAdminReviews(params: {
    where: Prisma.ReviewWhereInput;
    skip: number;
    take: number;
    sort: ReviewSort;
    /** Header-column sort; when present it replaces the preset `sort` ranking. */
    sortBy?: AdminReviewSortField;
    dir?: SortOrder;
  }) {
    return this.prisma.review.findMany({
      where: params.where,
      skip: params.skip,
      take: params.take,
      orderBy: params.sortBy
        ? this.buildAdminReviewOrderBy(params.sortBy, params.dir ?? 'desc')
        : this.buildReviewOrderBy(params.sort),
      include: {
        user: {
          select: {
            id: true,
            fullname: true,
            email: true,
            avatarUrl: true,
          },
        },
        movie: {
          select: {
            id: true,
            slug: true,
            title: true,
            posterUrl: true,
            genres: {
              select: { genre: { select: { name: true, nameVi: true } } },
            },
          },
        },
      },
    });
  }

  countAdminReviews(where: Prisma.ReviewWhereInput) {
    return this.prisma.review.count({ where });
  }

  /** Every vote the caller cast on a live review of one movie (all list pages). */
  getVotesByUserAndMovie(userId: string, movieId: string) {
    return this.prisma.reviewVote.findMany({
      where: { userId, review: { movieId, deletedAt: null } },
      select: { reviewId: true, value: true },
    });
  }

  /**
   * Sets the caller's vote to an explicit side. `updateMany` first (the common
   * path: switching sides) and only inserts when no row exists, so the write is
   * never a read-then-write; a double-click race lands on P2002 and is replayed
   * as the update it was meant to be.
   */
  async setReviewVote(
    client: DatabaseClient,
    data: { reviewId: string; userId: string; value: ReviewVoteValue },
  ): Promise<void> {
    const { reviewId, userId, value } = data;
    const updated = await client.reviewVote.updateMany({
      where: { reviewId, userId },
      data: { value },
    });
    if (updated.count > 0) return;

    try {
      await client.reviewVote.create({ data: { reviewId, userId, value } });
    } catch (error) {
      if (!this.isUniqueViolation(error)) throw error;
      await client.reviewVote.updateMany({
        where: { reviewId, userId },
        data: { value },
      });
    }
  }

  /** Idempotent: clearing a vote that is already gone is not an error. */
  deleteReviewVote(
    client: DatabaseClient,
    data: { reviewId: string; userId: string },
  ) {
    return client.reviewVote.deleteMany({
      where: { reviewId: data.reviewId, userId: data.userId },
    });
  }

  /**
   * Recomputes both tallies from the vote rows inside the caller's transaction.
   * Deriving them (never applying a delta) keeps the columns honest after a lost
   * race, and the conditional `updateMany` turns a review deleted mid-flight
   * into a no-op instead of a P2025.
   */
  async refreshVoteCounts(
    client: DatabaseClient,
    reviewId: string,
  ): Promise<{ upvoteCount: number; downvoteCount: number }> {
    const grouped = await client.reviewVote.groupBy({
      by: ['value'],
      where: { reviewId },
      _count: true,
    });

    let upvoteCount = 0;
    let downvoteCount = 0;
    for (const row of grouped) {
      if (row.value === ReviewVoteValue.up) upvoteCount = row._count;
      else downvoteCount = row._count;
    }

    await client.review.updateMany({
      where: { id: reviewId },
      data: { upvoteCount, downvoteCount },
    });

    return { upvoteCount, downvoteCount };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }

  private buildReviewOrderBy(
    sort: ReviewSort,
  ): Prisma.ReviewOrderByWithRelationInput[] {
    if (sort === 'helpful') {
      return [{ upvoteCount: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
    }
    if (sort === 'highest') {
      return [{ rating: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
    }
    if (sort === 'lowest') {
      return [{ rating: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];
    }
    return [{ createdAt: 'desc' }, { id: 'desc' }];
  }

  /** Header-column sort for the admin table; `author`/`movie` ride relations. */
  private buildAdminReviewOrderBy(
    sortBy: AdminReviewSortField,
    dir: SortOrder,
  ): Prisma.ReviewOrderByWithRelationInput[] {
    const primary: Prisma.ReviewOrderByWithRelationInput =
      sortBy === 'rating'
        ? { rating: dir }
        : sortBy === 'votes'
          ? { upvoteCount: dir }
          : sortBy === 'author'
            ? { user: { fullname: dir } }
            : sortBy === 'movie'
              ? { movie: { title: dir } }
              : { createdAt: dir };

    const tiebreak: Prisma.ReviewOrderByWithRelationInput[] =
      'createdAt' in primary
        ? [{ id: 'desc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }];
    return [primary, ...tiebreak];
  }
}
