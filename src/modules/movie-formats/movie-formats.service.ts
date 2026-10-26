import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MovieFormatsRepository } from './movie-formats.repository';
import { makeMovieFormatResponseSchema } from './schemas/movie-format.response.schema';
import { AdminFormatResponseSchema } from './schemas/admin-format.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { CreateFormatDto } from './dto/create-format.dto';
import { UpdateFormatDto } from './dto/update-format.dto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { requireNotInUse } from 'src/modules/food/utils/snack-in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

@Injectable()
export class MovieFormatsService {
  private readonly logger = new Logger(MovieFormatsService.name);

  constructor(
    private readonly movieFormatsRepository: MovieFormatsRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getActiveFormats(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.movieFormatsRepository.getActiveFormats();
    return makeMovieFormatResponseSchema(locale).array().parse(rows);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminFormats() {
    const rows = await this.movieFormatsRepository.getFormats();

    return Promise.all(
      rows.map(async (row) =>
        AdminFormatResponseSchema.parse({
          ...row,
          nameVi: row.nameVi,
          showtimeCount: await this.movieFormatsRepository.getShowtimeCount(
            row.id,
          ),
        }),
      ),
    );
  }

  async createFormat(dto: CreateFormatDto) {
    await this.requireUniqueName(dto.name);

    const created = await this.movieFormatsRepository.createFormat({
      name: dto.name,
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateFormatNamespaces();
    this.logger.log(`format created: id=${created.id} name=${created.name}`);

    return AdminFormatResponseSchema.parse({ ...created, showtimeCount: 0 });
  }

  async updateFormat(id: string, dto: UpdateFormatDto) {
    const format = await this.requireFormat(id);

    if (dto.name !== undefined && dto.name !== format.name) {
      await this.requireUniqueName(dto.name);
    }

    const updated = await this.movieFormatsRepository.updateFormatById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateFormatNamespaces();
    this.logger.log(`format updated: id=${id} active=${updated.isActive}`);

    return AdminFormatResponseSchema.parse({
      ...updated,
      showtimeCount: await this.movieFormatsRepository.getShowtimeCount(id),
    });
  }

  async deleteFormat(id: string) {
    await this.requireFormat(id);

    const showtimes = await this.movieFormatsRepository.getShowtimeCount(id);
    requireNotInUse(showtimes, 'Format');

    await this.movieFormatsRepository.deleteFormatById(id);
    await this.invalidateFormatNamespaces();
    this.logger.log(`format deleted: id=${id}`);

    return { id, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireFormat(id: string) {
    const format = await this.movieFormatsRepository.getById(id);
    if (!format) {
      throw new NotFoundException(`Format with id ${id} not found`);
    }
    return format;
  }

  /** Formats are keyed by name (schema `@unique`; seed convention `2D`/`3D`). */
  private async requireUniqueName(name: string) {
    const existing = await this.movieFormatsRepository.getByName(name);
    if (existing) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: `Format name "${name}" already exists`,
        status: HttpStatus.CONFLICT,
      });
    }
  }

  /** Formats feed movie filters AND every showtime slot/labels. */
  private invalidateFormatNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('formats', 'showtimes');
  }
}
