import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AgeRatingsRepository } from './age-ratings.repository';
import { makeAgeRatingResponseSchema } from './schemas/age-rating.response.schema';
import { AdminAgeRatingResponseSchema } from './schemas/admin-age-rating.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { CreateAgeRatingDto } from './dto/create-age-rating.dto';
import { UpdateAgeRatingDto } from './dto/update-age-rating.dto';
import { requireNotInUse } from 'src/modules/food/utils/snack-in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

@Injectable()
export class AgeRatingsService {
  private readonly logger = new Logger(AgeRatingsService.name);

  constructor(
    private readonly ageRatingsRepository: AgeRatingsRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getActiveAgeRatings(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.ageRatingsRepository.getActiveAgeRatings();
    return makeAgeRatingResponseSchema(locale).array().parse(rows);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminAgeRatings() {
    const rows = await this.ageRatingsRepository.getAgeRatings();

    return Promise.all(
      rows.map(async (row) =>
        AdminAgeRatingResponseSchema.parse({
          ...row,
          nameVi: row.nameVi,
          movieCount: await this.ageRatingsRepository.getMovieCount(row.id),
        }),
      ),
    );
  }

  async createAgeRating(dto: CreateAgeRatingDto) {
    const created = await this.ageRatingsRepository.createAgeRating({
      name: dto.name,
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateAgeRatingNamespaces();
    this.logger.log(
      `age rating created: id=${created.id} name=${created.name}`,
    );

    return AdminAgeRatingResponseSchema.parse({ ...created, movieCount: 0 });
  }

  async updateAgeRating(id: string, dto: UpdateAgeRatingDto) {
    await this.requireAgeRating(id);

    const updated = await this.ageRatingsRepository.updateAgeRatingById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateAgeRatingNamespaces();
    this.logger.log(`age rating updated: id=${id} active=${updated.isActive}`);

    return AdminAgeRatingResponseSchema.parse({
      ...updated,
      movieCount: await this.ageRatingsRepository.getMovieCount(id),
    });
  }

  async deleteAgeRating(id: string) {
    await this.requireAgeRating(id);

    const movies = await this.ageRatingsRepository.getMovieCount(id);
    requireNotInUse(movies, 'Age rating');

    await this.ageRatingsRepository.deleteAgeRatingById(id);
    await this.invalidateAgeRatingNamespaces();
    this.logger.log(`age rating deleted: id=${id}`);

    return { id, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireAgeRating(id: string) {
    const ageRating = await this.ageRatingsRepository.getById(id);
    if (!ageRating) {
      throw new NotFoundException(`Age rating with id ${id} not found`);
    }
    return ageRating;
  }

  /** Ratings feed movie filters AND movie detail cards. */
  private invalidateAgeRatingNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('age-ratings', 'movies');
  }
}
