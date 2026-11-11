import { PrismaService } from 'src/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { AdminGetMoviesDto } from './dto/admin-get-movies.dto';
import type { FeaturedState } from './types/featured-state.type';
import type { AdminMovieSortField } from './types/admin-movie-sort.type';
import type { SortOrder } from 'src/common/types/sort-order.type';
import { Prisma, MovieStatus } from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class MoviesRepository {
  constructor(private readonly prisma: PrismaService) {}

  withTransaction<T>(fn: (client: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(fn);
  }

  private readonly REGULAR_MOVIE_FIELDS = {
    id: true,
    slug: true,
    title: true,
    posterUrl: true,
    rating: true,
    duration: true,
    ageRating: { select: { name: true } },
    genres: {
      select: { genre: { select: { name: true, nameVi: true } } },
    },
  } as const satisfies Prisma.MovieSelect;

  private readonly FEATURED_MOVIE_FIELDS = {
    id: true,
    slug: true,
    title: true,
    posterUrl: true,
    trailerUrl: true,
    rating: true,
    duration: true,
    featuredLabel: true,
    featuredLabelVi: true,
    featuredDescription: true,
    featuredDescriptionVi: true,
    genres: { select: { genre: { select: { name: true } } } },
  } as const satisfies Prisma.MovieSelect;

  private readonly FULL_MOVIE_FIELDS = {
    ageRating: { select: { name: true } },
    genres: { include: { genre: true } },
    castMembers: {
      orderBy: [
        { sortOrder: 'asc' as const },
        { castMember: { name: 'asc' as const } },
      ],
      include: { castMember: true },
    },
  } satisfies Prisma.MovieInclude;

  private readonly RELATED_MOVIE_FIELDS = {
    id: true,
    slug: true,
    title: true,
    posterUrl: true,
    rating: true,
    duration: true,
    ageRating: { select: { name: true } },
    genres: {
      select: {
        genre: { select: { name: true, nameVi: true } },
        genreId: true,
      },
    },
    status: true,
    releaseDate: true,
  } as const satisfies Prisma.MovieSelect;

  private readonly MOVIE_ADMIN_FIELDS = {
    id: true,
    title: true,
    slug: true,
    status: true,
    posterUrl: true,
    trailerUrl: true,
    synopsis: true,
    synopsisVi: true,
    director: true,
    language: true,
    duration: true,
    releaseDate: true,
    rating: true,
    isFeatured: true,
    featuredLabel: true,
    featuredLabelVi: true,
    featuredDescription: true,
    featuredDescriptionVi: true,
    featuredFrom: true,
    featuredTo: true,
    featuredOrder: true,
    ageRating: { select: { id: true, name: true } },
    genres: {
      select: { genre: { select: { id: true, name: true, nameVi: true } } },
    },
    _count: { select: { showtimes: true, reviews: true, wishlists: true } },
  } as const satisfies Prisma.MovieSelect;

  private buildMovieWhereInput(params: GetMoviesDto): Prisma.MovieWhereInput {
    const filterConditions: Prisma.MovieWhereInput = {};

    if (params.featured) {
      const now = new Date();
      filterConditions.isFeatured = true;
      filterConditions.AND = [
        { OR: [{ featuredFrom: null }, { featuredFrom: { lte: now } }] },
        { OR: [{ featuredTo: null }, { featuredTo: { gte: now } }] },
      ];
    }

    if (params.status) {
      filterConditions.status = params.status;
    }

    if (params.search) {
      filterConditions.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { director: { contains: params.search, mode: 'insensitive' } },
        { synopsis: { contains: params.search, mode: 'insensitive' } },
        { synopsisVi: { contains: params.search, mode: 'insensitive' } },
        {
          genres: {
            some: {
              genre: {
                OR: [
                  { name: { contains: params.search, mode: 'insensitive' } },
                  { nameVi: { contains: params.search, mode: 'insensitive' } },
                ],
              },
            },
          },
        },
      ];
    }

    if (params.durationMin !== undefined || params.durationMax !== undefined) {
      const duration: { gte?: number; lte?: number } = {};
      if (params.durationMin !== undefined) duration.gte = params.durationMin;
      if (params.durationMax !== undefined) duration.lte = params.durationMax;
      filterConditions.duration = duration;
    }

    if (params.format) {
      filterConditions.showtimes = {
        some: {
          format: {
            name: { equals: params.format, mode: 'insensitive' },
          },
        },
      };
    }

    if (params.releaseFrom !== undefined || params.releaseTo !== undefined) {
      const releaseDate: { gte?: Date; lte?: Date } = {};
      if (params.releaseFrom !== undefined)
        releaseDate.gte = new Date(params.releaseFrom);
      if (params.releaseTo !== undefined)
        releaseDate.lte = new Date(params.releaseTo);
      filterConditions.releaseDate = releaseDate;
    }

    if (params.genres) {
      const genreList = params.genres
        .split(',')
        .map((genre) => genre.trim())
        .filter(Boolean);

      // Match canonical and Vietnamese names: with `?lang=vn` the FE filter
      // panel sends localized names (e.g. "Hành Động"), which only exist in
      // `nameVi` — matching both keeps the filter working in either locale.
      filterConditions.genres = {
        some: {
          genre: {
            OR: [
              { name: { in: genreList, mode: 'insensitive' } },
              { nameVi: { in: genreList, mode: 'insensitive' } },
            ],
          },
        },
      };
    }

    if (params.ageRating) {
      filterConditions.ageRating = {
        is: {
          name: { equals: params.ageRating, mode: 'insensitive' },
        },
      };
    }

    if (params.ratingMin !== undefined || params.ratingMax !== undefined) {
      const rating: Prisma.DecimalFilter = {};
      if (params.ratingMin !== undefined) rating.gte = params.ratingMin;
      if (params.ratingMax !== undefined) rating.lte = params.ratingMax;
      filterConditions.rating = rating;
    }

    return filterConditions;
  }

  async getMoviesByFilter(params: GetMoviesDto) {
    const page = Number(params.page) || 1;
    const limit = Number(params.limit) || 12;

    const filterConditions = this.buildMovieWhereInput(params);

    if (params.featured) {
      return this.prisma.movie.findMany({
        where: filterConditions,
        orderBy: [{ featuredOrder: 'asc' }, { releaseDate: 'desc' }],
        select: this.FEATURED_MOVIE_FIELDS,
      });
    }

    return this.prisma.movie.findMany({
      where: filterConditions,
      select: this.REGULAR_MOVIE_FIELDS,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        releaseDate: 'desc',
      },
    });
  }

  async countMoviesByFilter(params: GetMoviesDto) {
    const filterConditions = this.buildMovieWhereInput(params);

    return this.prisma.movie.count({
      where: filterConditions,
    });
  }

  async getMovieBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      include: this.FULL_MOVIE_FIELDS,
    });
  }

  /** Slim read used only to seed the related-movies ranking (no cast). */
  async getMovieRecommendationSeed(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: {
        id: true,
        status: true,
        genres: { select: { genreId: true } },
      },
    });
  }

  async getRelatedMovies(params: {
    excludeId: string;
    genreIds: string[];
    status: string;
    take: number;
  }) {
    const conditions: Prisma.MovieWhereInput[] = [
      { id: { not: params.excludeId } },
      { status: { not: MovieStatus.ended } },
    ];

    if (params.genreIds.length > 0) {
      conditions.push({
        OR: [
          { genres: { some: { genreId: { in: params.genreIds } } } },
          { status: params.status as MovieStatus },
        ],
      });
    }

    return this.prisma.movie.findMany({
      where: { AND: conditions },
      select: this.RELATED_MOVIE_FIELDS,
      // Unrated movies ("no review yet") must never top a "top rated" ranking:
      // PostgreSQL's DESC default puts NULLs first.
      orderBy: [
        { rating: { sort: 'desc', nulls: 'last' } },
        { releaseDate: 'desc' },
      ],
      take: Math.min(params.take * 4, 48),
    });
  }

  /**
   * Admin list where: the shared public filters minus `featured` (its boolean
   * means "inside the active window" on the storefront) plus `featuredState`,
   * which exposes the raw flag lifecycle admins manage.
   */
  private buildAdminMovieWhereInput(
    params: AdminGetMoviesDto,
  ): Prisma.MovieWhereInput {
    const where = this.buildMovieWhereInput({
      ...params,
      featured: undefined,
    });

    if (!params.featuredState) return where;

    const now = new Date();
    const featuredConditions: Record<FeaturedState, Prisma.MovieWhereInput> = {
      flagged: { isFeatured: true },
      active: {
        isFeatured: true,
        AND: [
          { OR: [{ featuredFrom: null }, { featuredFrom: { lte: now } }] },
          { OR: [{ featuredTo: null }, { featuredTo: { gte: now } }] },
        ],
      },
      scheduled: { isFeatured: true, featuredFrom: { gt: now } },
      expired: { isFeatured: true, featuredTo: { lt: now } },
    };

    return { AND: [where, featuredConditions[params.featuredState]] };
  }

  /**
   * Header-click sort for the admin table. Nullable columns keep `nulls: 'last'`
   * in both directions so unrated/unreleased rows never crowd the top; the
   * trailing `createdAt`/`id` pair keeps pagination stable when the primary
   * key ties.
   */
  private buildAdminMovieOrderBy(
    sort: AdminMovieSortField | undefined,
    dir: SortOrder = 'desc',
  ): Prisma.MovieOrderByWithRelationInput[] {
    // No `sort` means the historical default — `dir` alone must not flip it.
    const primary: Prisma.MovieOrderByWithRelationInput =
      sort === undefined
        ? { createdAt: 'desc' }
        : sort === 'title'
          ? { title: dir }
          : sort === 'status'
            ? { status: dir }
            : sort === 'releaseDate'
              ? { releaseDate: { sort: dir, nulls: 'last' } }
              : sort === 'duration'
                ? { duration: { sort: dir, nulls: 'last' } }
                : sort === 'rating'
                  ? { rating: { sort: dir, nulls: 'last' } }
                  : { createdAt: dir };

    const tiebreak: Prisma.MovieOrderByWithRelationInput[] =
      'createdAt' in primary
        ? [{ id: 'desc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }];
    return [primary, ...tiebreak];
  }

  async getAdminMovies(params: AdminGetMoviesDto) {
    const page = Number(params.page) || 1;
    const limit = Number(params.limit) || 12;

    return this.prisma.movie.findMany({
      where: this.buildAdminMovieWhereInput(params),
      select: this.MOVIE_ADMIN_FIELDS,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: this.buildAdminMovieOrderBy(params.sort, params.dir),
    });
  }

  countAdminMovies(params: AdminGetMoviesDto) {
    return this.prisma.movie.count({
      where: this.buildAdminMovieWhereInput(params),
    });
  }

  async createMovie(input: {
    data: Prisma.MovieCreateInput;
    castRows: CastLinkRow[];
    genreIds: string[];
  }) {
    return this.prisma.movie.create({
      data: {
        ...input.data,
        ...(input.genreIds.length > 0
          ? {
              genres: {
                create: input.genreIds.map((genreId) => ({
                  genre: { connect: { id: genreId } },
                })),
              },
            }
          : {}),
        ...(input.castRows.length > 0
          ? {
              castMembers: {
                create: input.castRows.map((row) => ({
                  roleName: row.roleName,
                  sortOrder: row.sortOrder,
                  castMember: { connect: { id: row.castId } },
                })),
              },
            }
          : {}),
      },
      select: this.MOVIE_ADMIN_FIELDS,
    });
  }

  async updateMovieBySlug(
    slug: string,
    data: Prisma.MovieUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.movie.update({
      where: { slug },
      data,
      select: this.MOVIE_ADMIN_FIELDS,
    });
  }

  /**
   * Recomputes `movie.rating` from the live reviews only: the average of the
   * non-deleted rows, or NULL when the movie has none. Conditional write so a
   * movie removed mid-transaction is a no-op instead of a P2025.
   */
  async refreshRating(client: DatabaseClient, movieId: string) {
    const aggregate = await client.review.aggregate({
      where: { movieId, deletedAt: null },
      _avg: { rating: true },
    });

    await client.movie.updateMany({
      where: { id: movieId },
      data: { rating: aggregate._avg.rating ?? null },
    });
  }

  async deleteMovieBySlug(slug: string) {
    return this.prisma.movie.delete({ where: { slug } });
  }

  getIdBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: { id: true },
    });
  }

  async countMovieUsage(slug: string) {
    const movie = await this.prisma.movie.findUnique({
      where: { slug },
      select: {
        _count: { select: { showtimes: true, reviews: true, wishlists: true } },
      },
    });
    return {
      showtimes: movie?._count.showtimes ?? 0,
      reviews: movie?._count.reviews ?? 0,
      wishlists: movie?._count.wishlists ?? 0,
    };
  }

  getGenreIdsByIds(ids: string[]) {
    return this.prisma.genre.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
  }

  getAgeRatingById(id: string) {
    return this.prisma.ageRating.findUnique({ where: { id } });
  }

  // ─── Trailer backfill ────────────────────────────────────────

  /** Movies that never got a trailer — the TMDB backfill's work list. */
  getMoviesMissingTrailer() {
    return this.prisma.movie.findMany({
      where: { trailerUrl: null },
      select: { id: true, title: true, releaseDate: true },
      orderBy: { releaseDate: 'desc' },
    });
  }

  /** Conditional so an admin who pasted a trailer meanwhile is not overwritten. */
  setTrailerById(id: string, trailerUrl: string) {
    return this.prisma.movie.updateMany({
      where: { id, trailerUrl: null },
      data: { trailerUrl },
    });
  }
}

/** A MovieCast link whose CastMember id was resolved by CastModule. */
interface CastLinkRow {
  castId: string;
  roleName: string | null;
  sortOrder: number;
}
