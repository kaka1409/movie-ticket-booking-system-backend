import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { MovieStatus } from 'src/generated/prisma/client';
import { WishlistService } from './wishlist.service';
import type { WishlistRepository } from './wishlist.repository';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

const USER_ID = 'user-1';
const MOVIE_ID = 'movie-1';

function entryRow(overrides: Record<string, unknown> = {}) {
  return {
    movieId: MOVIE_ID,
    createdAt: new Date('2026-01-10T08:00:00.000Z'),
    movie: {
      id: MOVIE_ID,
      slug: 'inception',
      title: 'Inception',
      posterUrl: 'https://img/poster.jpg',
      rating: '8.5',
      duration: 148,
      ageRating: { name: 'PG-13' },
      status: MovieStatus.now_showing,
      releaseDate: new Date('2026-01-01T00:00:00.000Z'),
      genres: [
        { genre: { name: 'Sci-Fi', nameVi: 'Khoa học viễn tưởng' } },
        { genre: null },
      ],
    },
    ...overrides,
  };
}

function harness(options: {
  entries?: Record<string, unknown>[];
  movie?: Record<string, unknown> | null;
  entry?: Record<string, unknown> | null;
  createResult?: Record<string, unknown>;
  createError?: Error;
  deleteResult?: Record<string, unknown>;
}) {
  const calls: Record<string, unknown[]> = {
    getWishlistByUserId: [],
    getMovieById: [],
    getWishlistEntry: [],
    createWishlistEntry: [],
    deleteWishlistEntry: [],
  };

  const repository = {
    getWishlistByUserId: (userId: string) => {
      calls.getWishlistByUserId.push(userId);
      return Promise.resolve(options.entries ?? [entryRow()]);
    },
    getMovieById: (movieId: string) => {
      calls.getMovieById.push(movieId);
      return Promise.resolve(
        options.movie === undefined ? { id: MOVIE_ID } : options.movie,
      );
    },
    getWishlistEntry: (userId: string, movieId: string) => {
      calls.getWishlistEntry.push({ userId, movieId });
      return Promise.resolve(
        options.entry === undefined ? { id: 'wl-1' } : options.entry,
      );
    },
    createWishlistEntry: (userId: string, movieId: string) => {
      calls.createWishlistEntry.push({ userId, movieId });
      if (options.createError) return Promise.reject(options.createError);
      return Promise.resolve(options.createResult ?? entryRow());
    },
    deleteWishlistEntry: (userId: string, movieId: string) => {
      calls.deleteWishlistEntry.push({ userId, movieId });
      return Promise.resolve(options.deleteResult ?? { id: 'wl-1' });
    },
  };

  const service = new WishlistService(
    repository as unknown as WishlistRepository,
  );

  return { service, calls };
}

describe('WishlistService.getWishlist', () => {
  it('maps entries through the locale schema', async () => {
    const { service, calls } = harness({});

    const result = await service.getWishlist(USER_ID, 'vn');

    expect(calls.getWishlistByUserId).toEqual([USER_ID]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      movieId: MOVIE_ID,
      addedAt: '2026-01-10T08:00:00.000Z',
      movie: {
        id: MOVIE_ID,
        slug: 'inception',
        title: 'Inception',
        genre: 'Khoa học viễn tưởng',
        genres: ['Khoa học viễn tưởng', ''],
        rating: 8.5,
        duration: 148,
        status: MovieStatus.now_showing,
        ageRating: 'PG-13',
        releaseDate: '2026-01-01',
      },
    });
  });
});

describe('WishlistService.addToWishlist', () => {
  it('404s when the movie does not exist', async () => {
    const { service, calls } = harness({ movie: null });

    await expect(
      service.addToWishlist(USER_ID, MOVIE_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.createWishlistEntry).toHaveLength(0);
  });

  it('returns the parsed item on success', async () => {
    const { service, calls } = harness({});

    const result = await service.addToWishlist(USER_ID, MOVIE_ID);

    expect(calls.createWishlistEntry).toEqual([
      { userId: USER_ID, movieId: MOVIE_ID },
    ]);
    expect(result.movieId).toBe(MOVIE_ID);
  });

  it('maps a P2002 duplicate to 409 ALREADY_WISHLISTED', async () => {
    const { service } = harness({
      createError: Object.assign(new Error('duplicate'), { code: 'P2002' }),
    });

    const error = (await service
      .addToWishlist(USER_ID, MOVIE_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.ALREADY_WISHLISTED);
    expect(error.getStatus()).toBe(409);
  });

  it('rethrows non-duplicate repository errors', async () => {
    const { service } = harness({
      createError: new Error('connection reset'),
    });

    await expect(service.addToWishlist(USER_ID, MOVIE_ID)).rejects.toThrow(
      'connection reset',
    );
  });
});

describe('WishlistService.removeFromWishlist', () => {
  it('404s when the entry is not in the wishlist', async () => {
    const { service, calls } = harness({ entry: null });

    await expect(
      service.removeFromWishlist(USER_ID, MOVIE_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.deleteWishlistEntry).toHaveLength(0);
  });

  it('deletes the entry and confirms', async () => {
    const { service, calls } = harness({});

    await expect(
      service.removeFromWishlist(USER_ID, MOVIE_ID),
    ).resolves.toEqual({ movieId: MOVIE_ID, deleted: true });
    expect(calls.deleteWishlistEntry).toEqual([
      { userId: USER_ID, movieId: MOVIE_ID },
    ]);
  });
});
