import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { AdminGetMoviesDto } from './dto/admin-get-movies.dto';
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
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { CastService } from 'src/modules/cast/cast.service';
import { ensureUniqueSlug, slugifyTitle } from './utils/slug.util';
import type { AdminMovieRow } from './interfaces/admin-movie-row.interface';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { Prisma } from 'src/generated/prisma/client';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

@Injectable()
export class MoviesService {
  private readonly logger = new Logger(MoviesService.name);

  constructor(
    private readonly moviesRepository: MoviesRepository,
    private readonly castService: CastService,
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
   * Recomputes `movie.rating` from the live reviews (NULL when there are none).
   * Called by the reviews module inside ITS transaction, so the caller threads
   * the client in — the transaction boundary stays with the writer.
   */
  async refreshRating(movieId: string, client: DatabaseClient) {
    await this.moviesRepository.refreshRating(client, movieId);
  }

  // ─── Admin: list / create / update / delete ───────────────────

  async getAdminMovies(query: AdminGetMoviesDto) {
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
        ...(dto.trailerUrl !== undefined && { trailerUrl: dto.trailerUrl }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
      castRows: dto.cast?.length
        ? await this.castService.resolveCastRows(dto.cast)
        : [],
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
      ...(dto.trailerUrl !== undefined && { trailerUrl: dto.trailerUrl }),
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

    const updated = await this.moviesRepository.updateMovieBySlug(slug, data);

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

    try {
      await this.moviesRepository.deleteMovieBySlug(slug);
    } catch (error) {
      // countMovieUsage is a fast-path check, not a lock: a concurrent insert
      // between it and the delete hits the FK (P2003) — same 409, not a 500.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2003'
      ) {
        throw new AppException({
          code: ERROR_CODES.MOVIE_IN_USE,
          message: `Movie "${slug}" is still referenced — archive it with status "ended" instead`,
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }
    await this.invalidateMovieNamespace();
    this.logger.log(`movie deleted: slug=${slug}`);

    return { slug, deleted: true };
  }

  // ─── Trailer backfill (TMDB) ─────────────────────────────────

  /** Work list for the TMDB trailer backfill: movies with no trailer yet. */
  listMoviesMissingTrailer() {
    return this.moviesRepository.getMoviesMissingTrailer();
  }

  /**
   * Writes a backfilled trailer. Conditional in the repository, so a URL an
   * admin pasted while the backfill was running wins; `false` = nothing written.
   */
  async setMovieTrailer(id: string, trailerUrl: string): Promise<boolean> {
    const { count } = await this.moviesRepository.setTrailerById(
      id,
      trailerUrl,
    );
    if (count === 0) return false;

    await this.invalidateMovieNamespace();
    return true;
  }

  // ─── helpers ─────────────────────────────────────────────────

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

  /** Movie title/poster/duration/ageRating are denormalised into showtime payloads too. */
  private async invalidateMovieNamespace(): Promise<void> {
    await this.cacheInvalidation.invalidateNamespaces('movies', 'showtimes');
  }
}
