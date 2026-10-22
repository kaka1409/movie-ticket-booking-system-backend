import { MoviesRepository } from './movies.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';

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
