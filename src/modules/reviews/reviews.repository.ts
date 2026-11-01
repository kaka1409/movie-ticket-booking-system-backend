import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { ReviewSort } from './types/review-sort.type';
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
      include: { user: { select: REVIEW_USER_SELECT } },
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

  private buildReviewOrderBy(
    sort: ReviewSort,
  ): Prisma.ReviewOrderByWithRelationInput[] {
    if (sort === 'highest') {
      return [{ rating: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
    }
    if (sort === 'lowest') {
      return [{ rating: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];
    }
    return [{ createdAt: 'desc' }, { id: 'desc' }];
  }
}
