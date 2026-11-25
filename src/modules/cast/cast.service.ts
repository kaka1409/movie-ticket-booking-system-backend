import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CastRepository } from './cast.repository';
import { AdminCastMemberResponseSchema } from './schemas/admin-cast-member.response.schema';
import { MovieCastListSchema } from './schemas/movie-cast.response.schema';
import { GetCastMembersDto } from './dto/get-cast-members.dto';
import { CreateCastMemberDto } from './dto/create-cast-member.dto';
import { UpdateCastMemberDto } from './dto/update-cast-member.dto';
import { CreateMovieCastDto } from './dto/create-movie-cast.dto';
import { UpdateMovieCastDto } from './dto/update-movie-cast.dto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

/** Cast entry shape `MoviesService.createMovie` needs after member resolution. */
export interface ResolvedCastRow {
  castId: string;
  roleName: string | null;
  sortOrder: number;
}

@Injectable()
export class CastService {
  private readonly logger = new Logger(CastService.name);

  constructor(
    private readonly castRepository: CastRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  // ─── Admin: cast member catalog ───────────────────────────────

  async getAdminCastMembers(query: GetCastMembersDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;

    const [members, total] = await Promise.all([
      this.castRepository.getCastMembers(query),
      this.castRepository.countCastMembers(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      members: members.map((row) =>
        AdminCastMemberResponseSchema.parse({
          id: row.id,
          name: row.name,
          imageUrl: row.imageUrl,
          movieCount: row._count.movies,
        }),
      ),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async createCastMember(dto: CreateCastMemberDto) {
    const existing = await this.castRepository.getCastMemberByName(dto.name);
    if (existing) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: `Cast member "${dto.name}" already exists`,
        status: HttpStatus.CONFLICT,
      });
    }

    const created = await this.createCastMemberRow({
      name: dto.name,
      ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
    });

    await this.invalidateMovieNamespace();
    this.logger.log(
      `cast member created: id=${created.id} name=${created.name}`,
    );

    return AdminCastMemberResponseSchema.parse({
      id: created.id,
      name: created.name,
      imageUrl: created.imageUrl,
      movieCount: created._count.movies,
    });
  }

  async updateCastMember(id: string, dto: UpdateCastMemberDto) {
    await this.requireCastMember(id);

    if (dto.name !== undefined) {
      const clash = await this.castRepository.getCastMemberByName(dto.name);
      if (clash && clash.id !== id) {
        throw new AppException({
          code: ERROR_CODES.CONFLICT,
          message: `Cast member "${dto.name}" already exists`,
          status: HttpStatus.CONFLICT,
        });
      }
    }

    const updated = await this.updateCastMemberRow(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
    });

    await this.invalidateMovieNamespace();
    this.logger.log(`cast member updated: id=${id} name=${updated.name}`);

    return AdminCastMemberResponseSchema.parse({
      id: updated.id,
      name: updated.name,
      imageUrl: updated.imageUrl,
      movieCount: updated._count.movies,
    });
  }

  async deleteCastMember(id: string) {
    const member = await this.requireCastMember(id);

    // CastMember has no isActive — a linked row can only be removed from its
    // movies first, so usage > 0 is a hard 409 rather than a deactivate hint.
    if (member._count.movies > 0) {
      throw new AppException({
        code: ERROR_CODES.IN_USE,
        message: `Cast member "${member.name}" is linked to ${member._count.movies} movie(s) — unlink it first`,
        status: HttpStatus.CONFLICT,
      });
    }

    await this.castRepository.deleteCastMemberById(id);
    await this.invalidateMovieNamespace();
    this.logger.log(`cast member deleted: id=${id}`);

    return { id, deleted: true };
  }

  // ─── Member resolution (consumed by MoviesModule) ─────────────

  /**
   * Find-or-create by exact name — the linking path tolerates duplicates the
   * catalog POST rejects. `imageUrl` only applies when the member is created.
   */
  async findOrCreateByName(
    name: string,
    imageUrl?: string,
  ): Promise<{ id: string }> {
    const existing = await this.castRepository.getCastMemberByName(name);
    if (existing) return { id: existing.id };

    try {
      const created = await this.castRepository.createCastMember({
        name,
        ...(imageUrl !== undefined && { imageUrl }),
      });
      return { id: created.id };
    } catch (error) {
      // A concurrent same-name insert won the race — that IS the member we
      // were asked to find, so re-read and return it.
      if (this.isUniqueViolation(error)) {
        const raced = await this.castRepository.getCastMemberByName(name);
        if (raced) return { id: raced.id };
      }
      throw error;
    }
  }

  /**
   * Resolves a movie-create cast payload into link rows: members are
   * find-or-created by name (deduping the old nested-create behaviour), and
   * `sortOrder` is the input index — lower first, matching cast display order.
   */
  async resolveCastRows(
    cast: { name: string; roleName?: string; imageUrl?: string }[],
  ): Promise<ResolvedCastRow[]> {
    const rows: ResolvedCastRow[] = [];
    for (const [index, entry] of cast.entries()) {
      const member = await this.findOrCreateByName(entry.name, entry.imageUrl);
      rows.push({
        castId: member.id,
        roleName: entry.roleName ?? null,
        sortOrder: index,
      });
    }
    return rows;
  }

  // ─── MovieCast links (moved from MoviesService) ───────────────

  async getMovieCast(slug: string) {
    const movie = await this.requireMovieBySlug(slug);
    if (!movie.castMembers) return { movieId: movie.id, items: [] };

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
    const movie = await this.requireMovieBySlug(slug);
    const member = await this.findOrCreateByName(dto.name, dto.imageUrl);

    if (await this.isCastLinked(movie.id, member.id)) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: `Cast member "${dto.name}" is already in the movie`,
        status: HttpStatus.CONFLICT,
      });
    }

    let entry: Awaited<ReturnType<CastRepository['addMovieCastRow']>>;
    try {
      entry = await this.castRepository.addMovieCastRow(
        movie.id,
        member.id,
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
      `cast added: movie=${slug} castId=${member.id} name=${dto.name}`,
    );

    return MovieCastListSchema.pick({ items: true }).parse({ items: [entry] });
  }

  async updateMovieCast(slug: string, castId: string, dto: UpdateMovieCastDto) {
    const movie = await this.requireMovieBySlug(slug);
    if (!(await this.castRepository.getMovieCastLink(movie.id, castId))) {
      throw new NotFoundException('Cast member not found in this movie');
    }

    const entry = await this.castRepository.updateMovieCastRow(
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
    const movie = await this.requireMovieBySlug(slug);

    const deleted = await this.castRepository.deleteMovieCastRow(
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

  private async requireMovieBySlug(slug: string) {
    const movie = await this.castRepository.getMovieCastBySlug(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }
    return movie;
  }

  private async requireCastMember(id: string) {
    const member = await this.castRepository.getCastMemberById(id);
    if (!member) {
      throw new NotFoundException(`Cast member with id ${id} not found`);
    }
    return member;
  }

  private async isCastLinked(movieId: string, castId: string) {
    return (
      (await this.castRepository.getMovieCastLink(movieId, castId)) !== null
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

  /**
   * The name check-then-write above cannot see a concurrent insert; the unique
   * index can. A P2002 on `castMember.name` is the same conflict the pre-check
   * would have raised — surface 409, not a raw 500.
   */
  private async createCastMemberRow(data: { name: string; imageUrl?: string }) {
    try {
      return await this.castRepository.createCastMember(data);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new AppException({
          code: ERROR_CODES.CONFLICT,
          message: `Cast member "${data.name}" already exists`,
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }
  }

  private async updateCastMemberRow(
    id: string,
    data: { name?: string; imageUrl?: string | null },
  ) {
    try {
      return await this.castRepository.updateCastMemberById(id, data);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new AppException({
          code: ERROR_CODES.CONFLICT,
          message: `Cast member "${data.name ?? id}" already exists`,
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }
  }

  /** Cast rides on the public movie detail payload, so writes invalidate `movies`. */
  private invalidateMovieNamespace(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('movies');
  }
}
