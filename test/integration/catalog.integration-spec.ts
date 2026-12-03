import { PrismaService } from '../../src/database/prisma/prisma.service';
import { GenresRepository } from '../../src/modules/genres/genres.repository';
import { MoviesRepository } from '../../src/modules/movies/movies.repository';
import type { GetMoviesDto } from '../../src/modules/movies/dto/get-movies.dto';
import { createPrismaService, resetDb, seedMovie } from './helpers';
import { wallClockDate } from '../../src/common/utils/showtime-fixture';

/**
 * Cheap smoke coverage for the catalog reads: include/select typos and
 * filter/pagination drift are invisible to unit mocks but break the wire
 * contract here.
 */
describe('Catalog repositories (integration)', () => {
  let prisma: PrismaService;
  let genresRepository: GenresRepository;
  let moviesRepository: MoviesRepository;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    genresRepository = new GenresRepository(prisma);
    moviesRepository = new MoviesRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  it('getActiveGenres returns only active rows in display order with locale fields', async () => {
    await prisma.genre.createMany({
      data: [
        { name: 'Drama', nameVi: 'Chính Kịch', sortOrder: 2 },
        { name: 'Action', nameVi: 'Hành Động', sortOrder: 1 },
        { name: 'Hidden', isActive: false, sortOrder: 0 },
      ],
    });

    const genres = await genresRepository.getActiveGenres();

    expect(genres.map((genre) => genre.name)).toEqual(['Action', 'Drama']);
    const action = genres.find((genre) => genre.name === 'Action');
    expect(action?.nameVi).toBe('Hành Động');
    // The select must carry exactly the wire fields — no `_count`, no isActive.
    expect(Object.keys(action!).sort()).toEqual(['id', 'name', 'nameVi']);
  });

  it('getMoviesByFilter paginates and countMoviesByFilter agrees', async () => {
    // releaseDate desc ordering: newest first.
    await seedMovie(prisma, {
      slug: 'oldest',
      releaseDate: wallClockDate(2024, 1, 1),
    });
    await seedMovie(prisma, {
      slug: 'middle',
      releaseDate: wallClockDate(2025, 1, 1),
    });
    await seedMovie(prisma, {
      slug: 'newest',
      releaseDate: wallClockDate(2026, 1, 1),
    });

    const pageOne = await moviesRepository.getMoviesByFilter({
      page: 1,
      limit: 2,
    });
    const pageTwo = await moviesRepository.getMoviesByFilter({
      page: 2,
      limit: 2,
    });
    const total = await moviesRepository.countMoviesByFilter({
      page: 1,
      limit: 2,
    });

    expect(pageOne.map((movie) => movie.slug)).toEqual(['newest', 'middle']);
    expect(pageTwo.map((movie) => movie.slug)).toEqual(['oldest']);
    expect(total).toBe(3);
  });

  it('filters by genre name (canonical or Vietnamese) and status', async () => {
    await seedMovie(prisma, {
      slug: 'action-flick',
      status: 'now_showing',
      genres: ['Action'],
    });
    const drama = await seedMovie(prisma, {
      slug: 'drama-flick',
      status: 'now_showing',
      genres: ['Drama'],
    });
    await seedMovie(prisma, {
      slug: 'upcoming-action',
      status: 'coming_soon',
      genres: ['Action'],
    });

    const actionMovies = await moviesRepository.getMoviesByFilter({
      genres: 'action',
      status: 'now_showing',
    } as unknown as GetMoviesDto);

    expect(actionMovies.map((movie) => movie.slug)).toEqual(['action-flick']);

    // The Vietnamese label resolves through `nameVi` too.
    await prisma.genre.updateMany({
      where: { name: 'Drama' },
      data: { nameVi: 'Tâm Lý' },
    });
    const viFilter = await moviesRepository.getMoviesByFilter({
      genres: 'tâm lý',
    });
    expect(viFilter.map((movie) => movie.slug)).toEqual([drama.slug]);
  });
});
