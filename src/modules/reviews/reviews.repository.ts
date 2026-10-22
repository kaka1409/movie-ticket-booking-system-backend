import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { ReviewSort } from './types/review-sort.type';
const REVIEW_USER_SELECT = {
  id: true,
  fullname: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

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
      where: { movieId },
      skip,
      take: limit,
      orderBy: this.buildReviewOrderBy(sort),
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  countReviewsByMovieId(movieId: string) {
    return this.prisma.review.count({ where: { movieId } });
  }

  getReviewsByUserId(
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

  countReviewsByUserId(userId: string) {
    return this.prisma.review.count({ where: { userId } });
  }

  getReviewRatingSummaryByMovieId(movieId: string) {
    return Promise.all([
      this.prisma.review.aggregate({
        where: { movieId },
        _avg: { rating: true },
        _count: true,
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where: { movieId },
        _count: true,
      }),
    ]);
  }

  createReview(data: {
    userId: string;
    movieId: string;
    rating: number;
    comment: string;
  }) {
    return this.prisma.review.create({
      data,
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  getReviewById(id: string) {
    return this.prisma.review.findUnique({
      where: { id },
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  updateReviewById(id: string, data: { rating?: number; comment?: string }) {
    return this.prisma.review.update({
      where: { id },
      data,
      include: { user: { select: REVIEW_USER_SELECT } },
    });
  }

  deleteReviewById(id: string) {
    return this.prisma.review.delete({ where: { id } });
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
