import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { AgeRatingsService } from './age-ratings.service';
import type { AgeRatingsRepository } from './age-ratings.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const RATING_ID = 'rating-1';

function catalogRow(overrides: Record<string, unknown> = {}) {
  return {
    id: RATING_ID,
    name: 'PG-13',
    nameVi: 'PG-13',
    sortOrder: 2,
    isActive: true,
    _count: { movies: 12 },
    ...overrides,
  };
}

function lookupRow(overrides: Record<string, unknown> = {}) {
  return { id: RATING_ID, name: 'PG-13', nameVi: '13+', ...overrides };
}

function harness(options: {
  activeRows?: Record<string, unknown>[];
  adminRows?: Record<string, unknown>[];
  byId?: Record<string, unknown> | null;
  movieCount?: number;
  created?: Record<string, unknown>;
  updated?: Record<string, unknown>;
}) {
  const calls: Record<string, unknown[]> = {
    getActiveAgeRatings: [],
    getAgeRatings: [],
    getById: [],
    getMovieCount: [],
    createAgeRating: [],
    updateAgeRatingById: [],
    deleteAgeRatingById: [],
    invalidate: [],
  };

  const repository = {
    getActiveAgeRatings: () => {
      calls.getActiveAgeRatings.push(true);
      return Promise.resolve(options.activeRows ?? [lookupRow()]);
    },
    getAgeRatings: () => Promise.resolve(options.adminRows ?? [catalogRow()]),
    getById: (id: string) => {
      calls.getById.push(id);
      return Promise.resolve(
        options.byId === undefined ? catalogRow() : options.byId,
      );
    },
    getMovieCount: (id: string) => {
      calls.getMovieCount.push(id);
      return Promise.resolve(options.movieCount ?? 0);
    },
    createAgeRating: (data: Record<string, unknown>) => {
      calls.createAgeRating.push(data);
      return Promise.resolve(
        options.created ?? {
          id: 'rating-new',
          name: 'R',
          nameVi: null,
          sortOrder: 4,
          isActive: true,
        },
      );
    },
    updateAgeRatingById: (id: string, data: Record<string, unknown>) => {
      calls.updateAgeRatingById.push({ id, data });
      return Promise.resolve(
        options.updated ?? {
          id,
          name: 'PG-13',
          nameVi: '13+',
          sortOrder: 2,
          isActive: false,
        },
      );
    },
    deleteAgeRatingById: (id: string) => {
      calls.deleteAgeRatingById.push(id);
      return Promise.resolve({ id });
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new AgeRatingsService(
    repository as unknown as AgeRatingsRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('AgeRatingsService.getActiveAgeRatings', () => {
  it('maps rows through the locale schema — English by default', async () => {
    const { service } = harness({});

    await expect(service.getActiveAgeRatings()).resolves.toEqual([
      { id: RATING_ID, name: 'PG-13' },
    ]);
  });

  it('prefers nameVi for lang=vn and falls back to canonical name', async () => {
    const { service } = harness({
      activeRows: [
        lookupRow(),
        lookupRow({ id: 'rating-2', name: 'G', nameVi: null }),
      ],
    });

    await expect(service.getActiveAgeRatings('vn')).resolves.toEqual([
      { id: RATING_ID, name: '13+' },
      { id: 'rating-2', name: 'G' },
    ]);
  });
});

describe('AgeRatingsService.getAdminAgeRatings', () => {
  it('maps _count.movies onto movieCount', async () => {
    const { service } = harness({});

    const result = await service.getAdminAgeRatings();

    expect(result).toEqual([
      {
        id: RATING_ID,
        name: 'PG-13',
        nameVi: 'PG-13',
        sortOrder: 2,
        isActive: true,
        movieCount: 12,
      },
    ]);
  });
});

describe('AgeRatingsService.createAgeRating', () => {
  it('passes provided fields and reports movieCount 0', async () => {
    const { service, calls } = harness({});

    const result = await service.createAgeRating({
      name: 'R',
      nameVi: 'R',
      isActive: false,
    });

    expect(calls.createAgeRating[0]).toEqual({
      name: 'R',
      nameVi: 'R',
      isActive: false,
    });
    expect(result).toMatchObject({ id: 'rating-new', movieCount: 0 });
    expect(calls.invalidate).toEqual([['age-ratings', 'movies', 'showtimes']]);
  });
});

describe('AgeRatingsService.updateAgeRating', () => {
  it('404s on an unknown id before writing', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(
      service.updateAgeRating(RATING_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.updateAgeRatingById).toHaveLength(0);
  });

  it('updates and returns the live movie count', async () => {
    const { service, calls } = harness({ movieCount: 9 });

    const result = await service.updateAgeRating(RATING_ID, {
      sortOrder: 3,
    });

    expect(calls.updateAgeRatingById[0]).toEqual({
      id: RATING_ID,
      data: { sortOrder: 3 },
    });
    expect(calls.getMovieCount).toEqual([RATING_ID]);
    expect(result.movieCount).toBe(9);
    expect(calls.invalidate).toEqual([['age-ratings', 'movies', 'showtimes']]);
  });
});

describe('AgeRatingsService.deleteAgeRating', () => {
  it('404s on an unknown id', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(service.deleteAgeRating(RATING_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(calls.deleteAgeRatingById).toHaveLength(0);
  });

  it('409 IN_USE when movies still reference the rating', async () => {
    const { service, calls } = harness({ movieCount: 5 });

    const error = (await service
      .deleteAgeRating(RATING_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IN_USE);
    expect(error.getStatus()).toBe(409);
    expect(calls.deleteAgeRatingById).toHaveLength(0);
  });

  it('deletes an unreferenced rating and invalidates', async () => {
    const { service, calls } = harness({ movieCount: 0 });

    await expect(service.deleteAgeRating(RATING_ID)).resolves.toEqual({
      id: RATING_ID,
      deleted: true,
    });
    expect(calls.deleteAgeRatingById).toEqual([RATING_ID]);
    expect(calls.invalidate).toEqual([['age-ratings', 'movies', 'showtimes']]);
  });
});
