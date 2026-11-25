import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type { ReviewsRepository } from './reviews.repository';
import type { MoviesService } from 'src/modules/movies/movies.service';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — injected fakes only, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/modules/movies/movies.service', () => ({
  MoviesService: class MoviesService {},
}));
jest.mock('src/modules/notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

const MOVIE_ID = 'movie-1';
const CLIENT = { name: 'client' };

function reviewRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'review-1',
    userId: 'user-1',
    movieId: MOVIE_ID,
    rating: 8,
    comment: 'Good',
    upvoteCount: 0,
    downvoteCount: 0,
    createdAt: new Date('2026-11-01T10:00:00.000Z'),
    user: { id: 'user-1', fullname: 'Alice', avatarUrl: null },
    movie: { title: 'Dune: Part Two', slug: 'dune-part-two' },
    ...overrides,
  };
}

/**
 * Every review write must recompute the movie's effective score in the SAME
 * transaction — the score and the review list can never disagree.
 */
function harness() {
  const refreshCalls: { movieId: string; client: unknown }[] = [];
  const hardDeleted: string[] = [];
  const softDeleted: string[] = [];
  const restored: string[] = [];
  const notices: { kind: 'removed' | 'restored'; userId: string }[] = [];
  const voteWrites: { reviewId: string; userId: string; value: string }[] = [];
  const voteClears: { reviewId: string; userId: string }[] = [];
  const voteRefreshes: string[] = [];
  const invalidated: string[][] = [];

  const repository = {
    getMovieIdBySlug: (): Promise<{ id: string } | null> =>
      Promise.resolve({ id: MOVIE_ID }),
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn(CLIENT),
    createReview: () => Promise.resolve(reviewRow()),
    updateReviewById: () => Promise.resolve(reviewRow({ rating: 9 })),
    getReviewById: (): Promise<ReturnType<typeof reviewRow> | null> =>
      Promise.resolve(reviewRow()),
    getReviewByIdIncludingDeleted: () => Promise.resolve(reviewRow()),
    getVotesByUserAndMovie: () =>
      Promise.resolve([{ reviewId: 'review-1', value: 'up' }]),
    setReviewVote: (
      _client: unknown,
      data: { reviewId: string; userId: string; value: string },
    ) => {
      voteWrites.push(data);
      return Promise.resolve();
    },
    deleteReviewVote: (
      _client: unknown,
      data: { reviewId: string; userId: string },
    ) => {
      voteClears.push(data);
      return Promise.resolve();
    },
    refreshVoteCounts: (_client: unknown, reviewId: string) => {
      voteRefreshes.push(reviewId);
      return Promise.resolve({ upvoteCount: 2, downvoteCount: 1 });
    },
    deleteReviewById: (_client: unknown, id: string) => {
      hardDeleted.push(id);
      return Promise.resolve(reviewRow());
    },
    softDeleteReviewById: (_client: unknown, id: string) => {
      softDeleted.push(id);
      return Promise.resolve({ count: 1 });
    },
    restoreReviewById: (_client: unknown, id: string) => {
      restored.push(id);
      return Promise.resolve({ count: 1 });
    },
  };

  const movies = {
    refreshRating: (movieId: string, client: unknown) => {
      refreshCalls.push({ movieId, client });
      return Promise.resolve();
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      invalidated.push(namespaces);
      return Promise.resolve();
    },
  };

  const notificationsService = {
    notifyReviewRemoved: (input: { userId: string }) => {
      notices.push({ kind: 'removed', userId: input.userId });
      return Promise.resolve();
    },
    notifyReviewRestored: (input: { userId: string }) => {
      notices.push({ kind: 'restored', userId: input.userId });
      return Promise.resolve();
    },
  };

  const service = new ReviewsService(
    repository as unknown as ReviewsRepository,
    movies as unknown as MoviesService,
    cacheInvalidation as unknown as CacheInvalidationService,
    notificationsService as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
  );

  return {
    service,
    repository,
    refreshCalls,
    hardDeleted,
    softDeleted,
    restored,
    notices,
    voteWrites,
    voteClears,
    voteRefreshes,
    invalidated,
  };
}

describe('ReviewsService — effective movie score', () => {
  it('recomputes the score inside the transaction of a new review', async () => {
    const harnessed = harness();

    const result = await harnessed.service.createReview('user-1', {
      movieSlug: 'dune',
      rating: 8,
      comment: 'Good',
    });

    expect(harnessed.refreshCalls).toEqual([
      { movieId: MOVIE_ID, client: CLIENT },
    ]);
    expect(result.rating).toBe(8);
  });

  it('leaves the score alone when the review is a duplicate', async () => {
    const harnessed = harness();
    harnessed.repository.createReview = () =>
      Promise.reject(Object.assign(new Error('duplicate'), { code: 'P2002' }));

    await expect(
      harnessed.service.createReview('user-1', {
        movieSlug: 'dune',
        rating: 8,
        comment: 'Good',
      }),
    ).rejects.toMatchObject({ code: ERROR_CODES.ALREADY_REVIEWED });

    expect(harnessed.refreshCalls).toHaveLength(0);
  });

  it('recomputes the score when a review is edited', async () => {
    const harnessed = harness();

    await harnessed.service.updateReview('user-1', 'review-1', { rating: 9 });

    expect(harnessed.refreshCalls).toEqual([
      { movieId: MOVIE_ID, client: CLIENT },
    ]);
  });

  it('recomputes the score after the owner hard-deletes a review', async () => {
    const harnessed = harness();

    await harnessed.service.deleteReview('user-1', 'review-1', 'USER');

    expect(harnessed.hardDeleted).toEqual(['review-1']);
    expect(harnessed.refreshCalls).toEqual([
      { movieId: MOVIE_ID, client: CLIENT },
    ]);
  });

  it('recomputes the score after an admin soft-deletes someone else review', async () => {
    const harnessed = harness();

    await harnessed.service.deleteReview('admin-1', 'review-1', 'ADMIN');

    expect(harnessed.softDeleted).toEqual(['review-1']);
    expect(harnessed.refreshCalls).toEqual([
      { movieId: MOVIE_ID, client: CLIENT },
    ]);
  });

  it('writes nothing when a user tries to delete another user review', async () => {
    const harnessed = harness();

    await expect(
      harnessed.service.deleteReview('user-2', 'review-1', 'USER'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(harnessed.hardDeleted).toHaveLength(0);
    expect(harnessed.softDeleted).toHaveLength(0);
    expect(harnessed.refreshCalls).toHaveLength(0);
  });

  it('recomputes the score when a soft-deleted review is restored', async () => {
    const harnessed = harness();

    await harnessed.service.restoreReview('review-1');

    expect(harnessed.restored).toEqual(['review-1']);
    expect(harnessed.refreshCalls).toEqual([
      { movieId: MOVIE_ID, client: CLIENT },
    ]);
  });

  it('refuses to restore a live review and keeps the score untouched', async () => {
    const harnessed = harness();
    harnessed.repository.restoreReviewById = () =>
      Promise.resolve({ count: 0 });

    const restoring = harnessed.service.restoreReview('review-1');

    await expect(restoring).rejects.toBeInstanceOf(AppException);
    await expect(restoring).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_STATE,
    });
    expect(harnessed.refreshCalls).toHaveLength(0);
    // Nothing was restored, so nothing may be announced as restored.
    expect(harnessed.notices).toHaveLength(0);
  });
});

describe('ReviewsService — moderation notices', () => {
  it('tells the owner when a moderator removes their review', async () => {
    const harnessed = harness();

    await harnessed.service.deleteReview('admin-1', 'review-1', 'ADMIN');

    expect(harnessed.notices).toEqual([{ kind: 'removed', userId: 'user-1' }]);
  });

  it('stays quiet when users delete their own review', async () => {
    const harnessed = harness();

    await harnessed.service.deleteReview('user-1', 'review-1', 'USER');

    expect(harnessed.notices).toEqual([]);
  });

  it('tells the owner when their review is published again', async () => {
    const harnessed = harness();

    await harnessed.service.restoreReview('review-1');

    expect(harnessed.notices).toEqual([{ kind: 'restored', userId: 'user-1' }]);
  });
});

describe('ReviewsService — helpfulness votes', () => {
  it('writes the vote and the recomputed tallies in one transaction', async () => {
    const harnessed = harness();

    const state = await harnessed.service.voteReview(
      'user-2',
      'review-1',
      'up',
    );

    expect(harnessed.voteWrites).toEqual([
      { reviewId: 'review-1', userId: 'user-2', value: 'up' },
    ]);
    expect(harnessed.voteRefreshes).toEqual(['review-1']);
    expect(state).toEqual({
      reviewId: 'review-1',
      upvoteCount: 2,
      downvoteCount: 1,
      myVote: 'up',
    });
  });

  it('answers with the caller end state when the vote is cleared', async () => {
    const harnessed = harness();

    const state = await harnessed.service.clearReviewVote('user-2', 'review-1');

    expect(harnessed.voteClears).toEqual([
      { reviewId: 'review-1', userId: 'user-2' },
    ]);
    expect(state).toEqual({
      reviewId: 'review-1',
      upvoteCount: 2,
      downvoteCount: 1,
      myVote: null,
    });
  });

  it('refuses to let an author vote on their own review', async () => {
    const harnessed = harness();

    await expect(
      harnessed.service.voteReview('user-1', 'review-1', 'up'),
    ).rejects.toMatchObject({ code: ERROR_CODES.SELF_VOTE });
    expect(harnessed.voteWrites).toHaveLength(0);
    expect(harnessed.voteRefreshes).toHaveLength(0);
  });

  it('treats a moderated (soft-deleted) review as not found', async () => {
    const harnessed = harness();
    harnessed.repository.getReviewById = () => Promise.resolve(null);

    await expect(
      harnessed.service.voteReview('user-2', 'review-1', 'down'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(harnessed.voteWrites).toHaveLength(0);
  });

  it('drops only the reviews cache — a vote never moves the movie score', async () => {
    const harnessed = harness();

    await harnessed.service.voteReview('user-2', 'review-1', 'up');

    expect(harnessed.invalidated).toEqual([['reviews']]);
  });

  it('lists the caller votes for a movie by slug', async () => {
    const harnessed = harness();

    const result = await harnessed.service.getMyReviewVotes('user-2', 'dune');

    expect(result).toEqual({
      votes: [{ reviewId: 'review-1', value: 'up' }],
    });
  });

  it('404s the vote list for an unknown movie slug', async () => {
    const harnessed = harness();
    harnessed.repository.getMovieIdBySlug = () => Promise.resolve(null);

    await expect(
      harnessed.service.getMyReviewVotes('user-2', 'nope'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ReviewsService.getReviewSortOptions', () => {
  const service = new ReviewsService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  it('returns English labels by default', () => {
    expect(service.getReviewSortOptions()).toEqual([
      { key: 'recent', label: 'Recent' },
      { key: 'helpful', label: 'Most Helpful' },
      { key: 'highest', label: 'Highest Rated' },
      { key: 'lowest', label: 'Lowest Rated' },
    ]);
  });

  it('returns Vietnamese labels for vn', () => {
    expect(service.getReviewSortOptions('vn')).toEqual([
      { key: 'recent', label: 'Gần đây' },
      { key: 'helpful', label: 'Hữu ích nhất' },
      { key: 'highest', label: 'Đánh giá cao nhất' },
      { key: 'lowest', label: 'Đánh giá thấp nhất' },
    ]);
  });
});
