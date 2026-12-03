import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { GenresService } from './genres.service';
import type { GenresRepository } from './genres.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

// Repository imports PrismaService (generated client cannot load under jest);
// the service never touches it — repository + cache are injected fakes.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const GENRE_ID = 'genre-1';

function catalogRow(overrides: Record<string, unknown> = {}) {
  return {
    id: GENRE_ID,
    name: 'Action',
    nameVi: 'Hành động',
    sortOrder: 1,
    isActive: true,
    _count: { movies: 3 },
    ...overrides,
  };
}

function lookupRow(overrides: Record<string, unknown> = {}) {
  return { id: GENRE_ID, name: 'Action', nameVi: 'Hành động', ...overrides };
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
    getActiveGenres: [],
    getGenres: [],
    getById: [],
    getMovieGenreCount: [],
    createGenre: [],
    updateGenreById: [],
    deleteGenreById: [],
    invalidate: [],
  };

  const repository = {
    getActiveGenres: () => {
      calls.getActiveGenres.push(true);
      return Promise.resolve(options.activeRows ?? [lookupRow()]);
    },
    getGenres: () => Promise.resolve(options.adminRows ?? [catalogRow()]),
    getById: (id: string) => {
      calls.getById.push(id);
      return Promise.resolve(
        options.byId === undefined ? catalogRow() : options.byId,
      );
    },
    getMovieGenreCount: (id: string) => {
      calls.getMovieGenreCount.push(id);
      return Promise.resolve(options.movieCount ?? 0);
    },
    createGenre: (data: Record<string, unknown>) => {
      calls.createGenre.push(data);
      return Promise.resolve(
        options.created ?? {
          id: 'genre-new',
          name: 'Comedy',
          nameVi: null,
          sortOrder: 5,
          isActive: true,
        },
      );
    },
    updateGenreById: (id: string, data: Record<string, unknown>) => {
      calls.updateGenreById.push({ id, data });
      return Promise.resolve(
        options.updated ?? {
          id,
          name: 'Action',
          nameVi: 'Hành động',
          sortOrder: 1,
          isActive: false,
        },
      );
    },
    deleteGenreById: (id: string) => {
      calls.deleteGenreById.push(id);
      return Promise.resolve({ id });
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new GenresService(
    repository as unknown as GenresRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('GenresService.getActiveGenres', () => {
  it('maps rows through the locale schema — English by default', async () => {
    const { service } = harness({});

    await expect(service.getActiveGenres()).resolves.toEqual([
      { id: GENRE_ID, name: 'Action' },
    ]);
  });

  it('prefers nameVi for lang=vn and falls back to name', async () => {
    const { service } = harness({
      activeRows: [
        lookupRow(),
        lookupRow({ id: 'genre-2', name: 'Drama', nameVi: null }),
      ],
    });

    await expect(service.getActiveGenres('vn')).resolves.toEqual([
      { id: GENRE_ID, name: 'Hành động' },
      { id: 'genre-2', name: 'Drama' },
    ]);
  });
});

describe('GenresService.getAdminGenres', () => {
  it('maps _count.movies onto movieCount and drops the count object', async () => {
    const { service } = harness({});

    const result = await service.getAdminGenres();

    expect(result).toEqual([
      {
        id: GENRE_ID,
        name: 'Action',
        nameVi: 'Hành động',
        sortOrder: 1,
        isActive: true,
        movieCount: 3,
      },
    ]);
    expect(result[0]).not.toHaveProperty('_count');
  });
});

describe('GenresService.createGenre', () => {
  it('passes only provided fields and reports movieCount 0', async () => {
    const { service, calls } = harness({});

    const result = await service.createGenre({
      name: 'Comedy',
      sortOrder: 5,
    });

    expect(calls.createGenre[0]).toEqual({ name: 'Comedy', sortOrder: 5 });
    expect(result).toMatchObject({ id: 'genre-new', movieCount: 0 });
    expect(calls.invalidate).toEqual([['genres', 'movies']]);
  });
});

describe('GenresService.updateGenre', () => {
  it('404s on an unknown id before writing', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(
      service.updateGenre(GENRE_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.updateGenreById).toHaveLength(0);
  });

  it('updates, re-counts movies and invalidates', async () => {
    const { service, calls } = harness({ movieCount: 7 });

    const result = await service.updateGenre(GENRE_ID, {
      nameVi: 'Hành động mới',
      isActive: false,
    });

    expect(calls.updateGenreById[0]).toEqual({
      id: GENRE_ID,
      data: { nameVi: 'Hành động mới', isActive: false },
    });
    expect(calls.getMovieGenreCount).toEqual([GENRE_ID]);
    expect(result.movieCount).toBe(7);
    expect(calls.invalidate).toEqual([['genres', 'movies']]);
  });
});

describe('GenresService.deleteGenre', () => {
  it('404s on an unknown id', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(service.deleteGenre(GENRE_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(calls.deleteGenreById).toHaveLength(0);
  });

  it('409 IN_USE when movies still reference the genre', async () => {
    const { service, calls } = harness({ movieCount: 2 });

    const error = (await service
      .deleteGenre(GENRE_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IN_USE);
    expect(error.getStatus()).toBe(409);
    expect(calls.deleteGenreById).toHaveLength(0);
  });

  it('deletes an unreferenced genre and invalidates', async () => {
    const { service, calls } = harness({ movieCount: 0 });

    await expect(service.deleteGenre(GENRE_ID)).resolves.toEqual({
      id: GENRE_ID,
      deleted: true,
    });
    expect(calls.deleteGenreById).toEqual([GENRE_ID]);
    expect(calls.invalidate).toEqual([['genres', 'movies']]);
  });
});
