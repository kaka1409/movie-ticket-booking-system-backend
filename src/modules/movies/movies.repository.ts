import { PrismaService } from 'src/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class MoviesRepository {
  constructor(private readonly prisma: PrismaService) {}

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
    castMembers: { include: { castMember: true } },
  } satisfies Prisma.MovieInclude;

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
}
