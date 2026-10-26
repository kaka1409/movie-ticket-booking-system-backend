import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { GenresRepository } from './genres.repository';
import { makeGenreResponseSchema } from './schemas/genre.response.schema';
import { AdminGenreResponseSchema } from './schemas/admin-genre.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';
import { requireNotInUse } from 'src/modules/food/utils/snack-in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

@Injectable()
export class GenresService {
  private readonly logger = new Logger(GenresService.name);

  constructor(
    private readonly genresRepository: GenresRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getActiveGenres(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.genresRepository.getActiveGenres();
    return makeGenreResponseSchema(locale).array().parse(rows);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminGenres() {
    const rows = await this.genresRepository.getGenres();

    return Promise.all(
      rows.map(async (row) =>
        AdminGenreResponseSchema.parse({
          ...row,
          nameVi: row.nameVi,
          movieCount: await this.genresRepository.getMovieGenreCount(row.id),
        }),
      ),
    );
  }

  async createGenre(dto: CreateGenreDto) {
    const created = await this.genresRepository.createGenre({
      name: dto.name,
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateGenreNamespaces();
    this.logger.log(`genre created: id=${created.id} name=${created.name}`);

    return AdminGenreResponseSchema.parse({ ...created, movieCount: 0 });
  }

  async updateGenre(id: string, dto: UpdateGenreDto) {
    await this.requireGenre(id);

    const updated = await this.genresRepository.updateGenreById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateGenreNamespaces();
    this.logger.log(`genre updated: id=${id} active=${updated.isActive}`);

    return AdminGenreResponseSchema.parse({
      ...updated,
      movieCount: await this.genresRepository.getMovieGenreCount(id),
    });
  }

  async deleteGenre(id: string) {
    await this.requireGenre(id);

    const movies = await this.genresRepository.getMovieGenreCount(id);
    requireNotInUse(movies, 'Genre');

    await this.genresRepository.deleteGenreById(id);
    await this.invalidateGenreNamespaces();
    this.logger.log(`genre deleted: id=${id}`);

    return { id, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireGenre(id: string) {
    const genre = await this.genresRepository.getById(id);
    if (!genre) {
      throw new NotFoundException(`Genre with id ${id} not found`);
    }
    return genre;
  }

  /** Genres feed movie cards/detail (denormalised genre text). */
  private invalidateGenreNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('genres', 'movies');
  }
}
