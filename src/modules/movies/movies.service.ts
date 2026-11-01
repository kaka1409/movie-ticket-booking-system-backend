import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { GetRelatedMoviesDto } from './dto/get-related-movies.dto';
import { MoviesRepository } from './movies.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import type { MovieViewInput } from './interfaces/movie-view-input.interface';
import { mapMovie, mapAdminMovie } from './mappers/movies.mapper';
import { rankRelatedMovies } from './mappers/related-movies.mapper';
import { AdminMovieResponseSchema } from './schemas/admin-movie.response.schema';
import { MovieCastListSchema } from './schemas/movie-cast.response.schema';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { CreateMovieCastDto } from './dto/create-movie-cast.dto';
import { UpdateMovieCastDto } from './dto/update-movie-cast.dto';
import { ensureUniqueSlug, slugifyTitle } from './utils/slug.util';
import type { AdminMovieRow } from './interfaces/admin-movie-row.interface';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { MovieStatus, Prisma } from 'src/generated/prisma/client';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

/**
 * Forward-only movie lifecycle: `coming_soon` can be announced, `now_showing`
 * can retire, `ended` never rebooks (a rerun re-release is a new entry).
 */
const MOVIE_STATUS_TRANSITIONS: Record<MovieStatus, MovieStatus[]> = {
  coming_soon: ['now_showing'],
  now_showing: ['ended'],
  ended: [],
};

@Injectable()
export class MoviesService {
  private readonly logger = new Logger(MoviesService.name);

  constructor(
    private readonly moviesRepository: MoviesRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getMoviesByFilter(query: GetMoviesDto) {
    const lang = resolveLocale(query.lang);
    if (query.featured) {
      const movies = await this.moviesRepository.getMoviesByFilter(query);
      return {
        movies: movies.map((movie: MovieViewInput) => mapMovie(movie, lang)),
        pagination: {},
      };
    }

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 12;

    const [movies, total] = await Promise.all([
      this.moviesRepository.getMoviesByFilter(query),
      this.moviesRepository.countMoviesByFilter(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      movies: movies.map((movie: MovieViewInput) => mapMovie(movie, lang)),
      pagination: {
        total,
        totalPages,
        page: page,
        limit: limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async getMovieBySlug(slug: string, lang: SupportedLocale = 'en') {
    const movie = await this.moviesRepository.getMovieBySlug(slug);

    if (!movie)
      throw new NotFoundException(`Movie with slug ${slug} not found`);

    return mapMovie(movie, resolveLocale(lang));
  }

  async getRelatedMovies(slug: string, query: GetRelatedMoviesDto) {
    const seed = await this.moviesRepository.getMovieRecommendationSeed(slug);

    if (!seed) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    const limit = query.limit ?? 6;
    const genreIds = seed.genres.map((entry) => entry.genreId);

    const rows = await this.moviesRepository.getRelatedMovies({
      excludeId: seed.id,
      genreIds,
      status: seed.status,
      take: limit,
    });

    const ranked = rankRelatedMovies(rows, {
      genreIds,
      status: seed.status,
      limit,
    });

    return ranked.map((row) =>
      mapMovie(
        row as unknown as Parameters<typeof mapMovie>[0],
        resolveLocale(query.lang),
      ),
    );
  }

  /**
   * Recomputes `movie.rating` from the live reviews (fallback: the editorial
   * score). Called by the reviews module inside ITS transaction, so the caller
   * threads the client in — the transaction boundary stays with the writer.
   */
  async refreshRating(movieId: string, client: DatabaseClient) {
    await this.moviesRepository.refreshRating(client, movieId);
  }

  // ─── Admin: list / create / update / delete ───────────────────

  async getAdminMovies(query: GetMoviesDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 12;

    const [movies, total] = await Promise.all([
      this.moviesRepository.getAdminMovies(query),
      this.moviesRepository.countAdminMovies(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      movies: movies.map((row: AdminMovieRow) =>
        AdminMovieResponseSchema.parse(mapAdminMovie(row)),
      ),
      counts: movies.map((row: AdminMovieRow) => ({
        id: row.id,
        showtimes: row._count?.showtimes ?? 0,
        reviews: row._count?.reviews ?? 0,
        wishlists: row._count?.wishlists ?? 0,
      })),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async createMovie(dto: CreateMovieDto) {
    if (dto.ageRatingId) {
      await this.requireAgeRating(dto.ageRatingId);
    }
    if (dto.genreIds?.length) {
      await this.requireGenresExist(dto.genreIds);
    }

    const baseSlug = slugifyTitle(dto.slug ?? dto.title);
    if (!baseSlug) {
      throw new BadRequestException(
        `Title "${dto.title}" cannot become a slug`,
      );
    }
    const slug = await ensureUniqueSlug(baseSlug, async (candidate) => {
      return (await this.moviesRepository.getIdBySlug(candidate)) !== null;
    });

    const created = await this.moviesRepository.createMovie({
      data: {
        title: dto.title,
        slug,
        ...(dto.synopsis !== undefined && { synopsis: dto.synopsis }),
        ...(dto.synopsisVi !== undefined && { synopsisVi: dto.synopsisVi }),
        ...(dto.director !== undefined && { director: dto.director }),
        ...(dto.language !== undefined && { language: dto.language }),
        ...(dto.duration !== undefined && { duration: dto.duration }),
        ...(dto.releaseDate !== undefined && {
          releaseDate: new Date(dto.releaseDate),
        }),
        ...(dto.ageRatingId !== undefined && {
          ageRating: { connect: { id: dto.ageRatingId } },
        }),
        ...(dto.posterUrl !== undefined && { posterUrl: dto.posterUrl }),
        ...(dto.status !== undefined && { status: dto.status }),
        // A fresh movie has no reviews, so the editorial score IS the effective one.
        editorialRating: dto.editorialRating ?? 0,
        rating: dto.editorialRating ?? 0,
      },
      castRows: (dto.cast ?? []).map((cast, index) => ({
        name: cast.name,
        roleName: cast.roleName ?? null,
        imageUrl: cast.imageUrl ?? null,
        sortOrder: index,
      })),
      genreIds: dto.genreIds ?? [],
    });

    await this.invalidateMovieNamespace();
    this.logger.log(`movie created: id=${created.id} slug=${created.slug}`);

    return AdminMovieResponseSchema.parse(mapAdminMovie(created));
  }

  async updateMovieBySlug(slug: string, dto: UpdateMovieDto) {
    const movie = await this.moviesRepository.getMovieBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    if (
      dto.status &&
      !MOVIE_STATUS_TRANSITIONS[movie.status].includes(dto.status)
    ) {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: `Movie status only moves forward: coming_soon → now_showing → ended (current: ${movie.status})`,
        status: HttpStatus.CONFLICT,
      });
    }

    if (dto.genreIds) {
      await this.requireGenresExist(dto.genreIds);
    }
    if (dto.ageRatingId) {
      await this.requireAgeRating(dto.ageRatingId);
    }

    this.assertFeaturedWindow(movie, dto);

    const data: Prisma.MovieUpdateInput = {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.synopsis !== undefined && { synopsis: dto.synopsis }),
      ...(dto.synopsisVi !== undefined && { synopsisVi: dto.synopsisVi }),
      ...(dto.director !== undefined && { director: dto.director }),
      ...(dto.language !== undefined && { language: dto.language }),
      ...(dto.duration !== undefined && { duration: dto.duration }),
      ...(dto.releaseDate !== undefined && {
        releaseDate: new Date(dto.releaseDate),
      }),
      ...(dto.ageRatingId !== undefined && {
        ageRating:
          dto.ageRatingId === null
            ? { disconnect: true }
            : { connect: { id: dto.ageRatingId } },
      }),
      ...(dto.posterUrl !== undefined && { posterUrl: dto.posterUrl }),
      ...(dto.isFeatured !== undefined && { isFeatured: dto.isFeatured }),
      ...(dto.featuredLabel !== undefined && {
        featuredLabel: dto.featuredLabel,
      }),
      ...(dto.featuredLabelVi !== undefined && {
        featuredLabelVi: dto.featuredLabelVi,
      }),
      ...(dto.featuredDescription !== undefined && {
        featuredDescription: dto.featuredDescription,
      }),
      ...(dto.featuredDescriptionVi !== undefined && {
        featuredDescriptionVi: dto.featuredDescriptionVi,
      }),
      ...(dto.featuredFrom !== undefined && {
        featuredFrom:
          dto.featuredFrom === null ? null : new Date(dto.featuredFrom),
      }),
      ...(dto.featuredTo !== undefined && {
        featuredTo: dto.featuredTo === null ? null : new Date(dto.featuredTo),
      }),
      ...(dto.featuredOrder !== undefined && {
        featuredOrder: dto.featuredOrder,
      }),
      ...(dto.editorialRating !== undefined && {
        editorialRating: dto.editorialRating,
      }),
      ...(dto.genreIds !== undefined && {
        genres: {
          deleteMany: {},
          ...(dto.genreIds.length > 0
            ? {
                create: dto.genreIds.map((genreId) => ({
                  genre: { connect: { id: genreId } },
                })),
              }
            : {}),
        },
      }),
    };

    // The effective score has to follow the editorial one — but only while the
    // movie has no live reviews (the crowd average wins once it has any), which
    // is exactly what `refreshRating` decides.
    const updated =
      dto.editorialRating === undefined
        ? await this.moviesRepository.updateMovieBySlug(slug, data)
        : await this.moviesRepository.withTransaction(async (tx) => {
            const row = await this.moviesRepository.updateMovieBySlug(
              slug,
              data,
              tx,
            );
            await this.moviesRepository.refreshRating(tx, row.id);
            return row;
          });

    await this.invalidateMovieNamespace();
    this.logger.log(`movie updated: id=${updated.id} slug=${updated.slug}`);

    return AdminMovieResponseSchema.parse(mapAdminMovie(updated));
  }

  async deleteMovieBySlug(slug: string) {
    const movie = await this.moviesRepository.getMovieBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    const usage = await this.moviesRepository.countMovieUsage(slug);
    if (usage.showtimes > 0 || usage.reviews > 0 || usage.wishlists > 0) {
      throw new AppException({
        code: ERROR_CODES.MOVIE_IN_USE,
        message: `Movie has ${usage.showtimes} showtime(s), ${usage.reviews} review(s), ${usage.wishlists} wishlist entr(y/ies) — archive it with status "ended" instead`,
        status: HttpStatus.CONFLICT,
      });
    }

    await this.moviesRepository.deleteMovieBySlug(slug);
    await this.invalidateMovieNamespace();
    this.logger.log(`movie deleted: slug=${slug}`);

    return { slug, deleted: true };
  }

  // ─── Admin: cast entries ──────────────────────────────────────

  async getMovieCast(slug: string) {
    const movie = await this.moviesRepository.getMovieCastBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    const items = movie.castMembers.map((entry) => ({
      castId: entry.castId,
      roleName: entry.roleName,
      sortOrder: entry.sortOrder,
      name: entry.castMember.name,
      imageUrl: entry.castMember.imageUrl,
    }));

    return MovieCastListSchema.parse({ movieId: movie.id, items });
  }

  async addMovieCast(slug: string, dto: CreateMovieCastDto) {
    const movie = await this.moviesRepository.getIdBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    let castMember = await this.moviesRepository.getCastMemberByName(dto.name);
    if (!castMember) {
      castMember = await this.moviesRepository.createCastMember({
        name: dto.name,
        ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
      });
    } else if (await this.isCastLinked(movie.id, castMember.id)) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: `Cast member "${dto.name}" is already in the movie`,
        status: HttpStatus.CONFLICT,
      });
    }

    let entry: Awaited<ReturnType<MoviesRepository['addMovieCastRow']>>;
    try {
      entry = await this.moviesRepository.addMovieCastRow(
        movie.id,
        castMember.id,
        dto.roleName ?? null,
      );
    } catch (error) {
      // Lost the race: another request linked the same cast member first.
      if (this.isUniqueViolation(error)) {
        throw new AppException({
          code: ERROR_CODES.CONFLICT,
          message: `Cast member "${dto.name}" is already in the movie`,
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }

    await this.invalidateMovieNamespace();
    this.logger.log(
      `cast added: movie=${slug} castId=${castMember.id} name=${dto.name}`,
    );

    return MovieCastListSchema.pick({ items: true }).parse({ items: [entry] });
  }

  async updateMovieCast(slug: string, castId: string, dto: UpdateMovieCastDto) {
    const movie = await this.moviesRepository.getIdBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }
    if (!(await this.moviesRepository.getMovieCastLink(movie.id, castId))) {
      throw new NotFoundException('Cast member not found in this movie');
    }

    const entry = await this.moviesRepository.updateMovieCastRow(
      movie.id,
      castId,
      {
        ...(dto.roleName !== undefined && { roleName: dto.roleName }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...((dto.name !== undefined || dto.imageUrl !== undefined) && {
          castMember: {
            update: {
              ...(dto.name !== undefined && { name: dto.name }),
              ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
            },
          },
        }),
      },
    );

    await this.invalidateMovieNamespace();
    this.logger.log(`cast updated: movie=${slug} castId=${castId}`);

    return MovieCastListSchema.pick({ items: true }).parse({ items: [entry] });
  }

  async deleteMovieCast(slug: string, castId: string) {
    const movie = await this.moviesRepository.getIdBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }

    const deleted = await this.moviesRepository.deleteMovieCastRow(
      movie.id,
      castId,
    );
    if (deleted.count === 0) {
      throw new NotFoundException('Cast member not found in this movie');
    }

    await this.invalidateMovieNamespace();
    this.logger.log(`cast removed: movie=${slug} castId=${castId}`);

    return { castId, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async isCastLinked(movieId: string, castId: string) {
    return (
      (await this.moviesRepository.getMovieCastLink(movieId, castId)) !== null
    );
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }

  private async requireAgeRating(id: string) {
    if (!(await this.moviesRepository.getAgeRatingById(id))) {
      throw new BadRequestException(`Age rating ${id} does not exist`);
    }
  }

  private async requireGenresExist(ids: string[]) {
    const found = await this.moviesRepository.getGenreIdsByIds(ids);
    const foundIds = new Set<string>(found.map((row) => row.id));
    const missing = ids.filter((id) => !foundIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Unknown genre id(s): ${missing.join(', ')}`,
      );
    }
  }

  /**
   * The featured window stays coherent across a partial update: an edited
   * bound is validated against the OTHER bound already in the row (or the
   * incoming one when both arrive, in which case this check runs twice and
   * both orderings trip it).
   */
  private assertFeaturedWindow(
    movie: { featuredFrom: Date | null; featuredTo: Date | null },
    dto: UpdateMovieDto,
  ): void {
    for (const pair of [
      { from: dto.featuredFrom, to: dto.featuredTo },
      {
        from: dto.featuredFrom ?? movie.featuredFrom,
        to: movie.featuredTo,
      },
      {
        from: movie.featuredFrom,
        to: dto.featuredTo ?? movie.featuredTo,
      },
    ] as const) {
      const from =
        typeof pair.from === 'string' ? new Date(pair.from) : pair.from;
      const to = typeof pair.to === 'string' ? new Date(pair.to) : pair.to;
      if (from && to && from.getTime() > to.getTime()) {
        throw new BadRequestException(
          'featuredFrom must be on or before featuredTo',
        );
      }
    }
  }

  private async invalidateMovieNamespace(): Promise<void> {
    await this.cacheInvalidation.invalidateNamespaces('movies');
  }
}
