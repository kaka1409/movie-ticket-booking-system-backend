import { PrismaService } from 'src/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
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
    synopsis: true,
    synopsisVi: true,
    director: true,
    language: true,
    duration: true,
    releaseDate: true,
    rating: true,
    editorialRating: true,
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
      orderBy: [{ rating: 'desc' }, { releaseDate: 'desc' }],
      take: Math.min(params.take * 4, 48),
    });
  }

  async getAdminMovies(params: GetMoviesDto) {
    const page = Number(params.page) || 1;
    const limit = Number(params.limit) || 12;

    return this.prisma.movie.findMany({
      where: this.buildMovieWhereInput({ ...params, featured: undefined }),
      select: this.MOVIE_ADMIN_FIELDS,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  countAdminMovies(params: GetMoviesDto) {
    return this.prisma.movie.count({
      where: this.buildMovieWhereInput({ ...params, featured: undefined }),
    });
  }

  /** Cast list for a movie (independent of the public detail mapper). */
  getMovieCastBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: {
        id: true,
        castMembers: {
          orderBy: [{ sortOrder: 'asc' }, { castMember: { name: 'asc' } }],
          select: {
            castId: true,
            roleName: true,
            sortOrder: true,
            castMember: { select: { name: true, imageUrl: true } },
          },
        },
      },
    });
  }

  async createMovie(input: {
    data: Prisma.MovieCreateInput;
    castRows: CastRowInput[];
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
                  castMember: {
                    create: { name: row.name, imageUrl: row.imageUrl },
                  },
                })),
              },
            }
          : {}),
      },
      include: this.MOVIE_ADMIN_FIELDS,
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
      include: this.MOVIE_ADMIN_FIELDS,
    });
  }

  /**
   * Recomputes the effective score (`movie.rating`) from the live reviews,
   * falling back to the editorial score when the last review is gone. The
   * caller supplies the client so this can join the review write's transaction.
   */
  async refreshRating(client: DatabaseClient, movieId: string) {
    const [aggregate, movie] = await Promise.all([
      client.review.aggregate({
        where: { movieId, deletedAt: null },
        _avg: { rating: true },
      }),
      client.movie.findUnique({
        where: { id: movieId },
        select: { editorialRating: true },
      }),
    ]);

    if (!movie) return;

    await client.movie.update({
      where: { id: movieId },
      data: { rating: aggregate._avg.rating ?? Number(movie.editorialRating) },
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

  getCastMemberByName(name: string) {
    return this.prisma.castMember.findFirst({ where: { name } });
  }

  createCastMember(data: { name: string; imageUrl?: string }) {
    return this.prisma.castMember.create({ data });
  }

  getMovieCastLink(movieId: string, castId: string) {
    return this.prisma.movieCast.findUnique({
      where: {
        movieId_castId: { movieId, castId },
      },
      select: {
        movieId: true,
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  addMovieCastRow(
    movieId: string,
    castId: string,
    roleName: string | null,
    sortOrder = 0,
  ) {
    return this.prisma.movieCast.create({
      data: {
        movieId,
        castId,
        roleName,
        sortOrder,
      },
      select: {
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  updateMovieCastRow(
    movieId: string,
    castId: string,
    data: Prisma.MovieCastUpdateInput,
  ) {
    return this.prisma.movieCast.update({
      where: { movieId_castId: { movieId, castId } },
      data,
      select: {
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  deleteMovieCastRow(movieId: string, castId: string) {
    return this.prisma.movieCast.deleteMany({
      where: { movieId, castId },
    });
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
}

interface CastRowInput {
  name: string;
  roleName: string | null;
  imageUrl: string | null;
  sortOrder: number;
}
