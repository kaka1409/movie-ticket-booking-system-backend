import { MoviesRepository } from './movies.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — the repository is built over injected fakes, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

type WhereCapture = { where: Record<string, unknown> };

/** Builds a repository over a stub Prisma client that records `where` inputs. */
function makeRepository() {
  const captured: WhereCapture[] = [];
  const movie = {
    findMany: (args: WhereCapture) => {
      captured.push(args);
      return Promise.resolve([]);
    },
  };
  const repository = new MoviesRepository({
    movie,
  } as unknown as PrismaService);

  return { repository, captured };
}

describe('MoviesRepository — rating range filter', () => {
  it('applies only a lower bound', async () => {
    const { repository, captured } = makeRepository();

    await repository.getMoviesByFilter({
      page: 1,
      limit: 12,
      ratingMin: 4.5,
    });

    expect(captured[0].where.rating).toEqual({ gte: 4.5 });
  });

  it('applies only an upper bound', async () => {
    const { repository, captured } = makeRepository();

    await repository.getMoviesByFilter({
      page: 1,
      limit: 12,
      ratingMax: 8,
    });

    expect(captured[0].where.rating).toEqual({ lte: 8 });
  });

  it('applies both bounds', async () => {
    const { repository, captured } = makeRepository();

    await repository.getMoviesByFilter({
      page: 1,
      limit: 12,
      ratingMin: 4.5,
      ratingMax: 8,
    });

    expect(captured[0].where.rating).toEqual({ gte: 4.5, lte: 8 });
  });

  it('honours a zero bound (0 is a real bound, not "unset")', async () => {
    const { repository, captured } = makeRepository();

    await repository.getMoviesByFilter({
      page: 1,
      limit: 12,
      ratingMin: 0,
      ratingMax: 0,
    });

    expect(captured[0].where.rating).toEqual({ gte: 0, lte: 0 });
  });

  it('omits the rating filter when neither bound is given', async () => {
    const { repository, captured } = makeRepository();

    await repository.getMoviesByFilter({ page: 1, limit: 12 });

    expect(captured[0].where).not.toHaveProperty('rating');
  });
});

describe('MoviesRepository — refreshRating', () => {
  /** Effective score = live-review average, editorial score when there is none. */
  function makeRatingRepository(options: {
    average: number | null;
    editorialRating?: number;
    movieExists?: boolean;
  }) {
    const aggregateCalls: Record<string, unknown>[] = [];
    const updates: { where: { id: string }; data: { rating: number } }[] = [];
    const client = {
      review: {
        aggregate: (args: Record<string, unknown>) => {
          aggregateCalls.push(args);
          return Promise.resolve({ _avg: { rating: options.average } });
        },
      },
      movie: {
        findUnique: () =>
          Promise.resolve(
            options.movieExists === false
              ? null
              : { editorialRating: options.editorialRating ?? 0 },
          ),
        update: (args: { where: { id: string }; data: { rating: number } }) => {
          updates.push(args);
          return Promise.resolve(args);
        },
      },
    };

    return {
      repository: new MoviesRepository({} as unknown as PrismaService),
      client,
      aggregateCalls,
      updates,
    };
  }

  it('stores the live-review average when the movie has reviews', async () => {
    const { repository, client, aggregateCalls, updates } =
      makeRatingRepository({ average: 8.666666, editorialRating: 7.5 });

    await repository.refreshRating(
      client as unknown as DatabaseClient,
      'movie-1',
    );

    expect(aggregateCalls[0]).toEqual({
      where: { movieId: 'movie-1', deletedAt: null },
      _avg: { rating: true },
    });
    expect(updates).toEqual([
      { where: { id: 'movie-1' }, data: { rating: 8.666666 } },
    ]);
  });

  it('falls back to the editorial score once the last review is gone', async () => {
    const { repository, client, updates } = makeRatingRepository({
      average: null,
      editorialRating: 7.5,
    });

    await repository.refreshRating(
      client as unknown as DatabaseClient,
      'movie-1',
    );

    expect(updates[0].data.rating).toBe(7.5);
  });

  it('does not write when the movie no longer exists', async () => {
    const { repository, client, updates } = makeRatingRepository({
      average: 9,
      movieExists: false,
    });

    await repository.refreshRating(
      client as unknown as DatabaseClient,
      'movie-1',
    );

    expect(updates).toHaveLength(0);
  });
});
