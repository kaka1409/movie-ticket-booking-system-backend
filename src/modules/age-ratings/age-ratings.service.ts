import { Injectable } from '@nestjs/common';
import { AgeRatingsRepository } from './age-ratings.repository';
import { makeAgeRatingResponseSchema } from './schemas/age-rating.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class AgeRatingsService {
  constructor(private readonly ageRatingsRepository: AgeRatingsRepository) {}

  async getActiveAgeRatings(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.ageRatingsRepository.findActiveAgeRatings();
    return makeAgeRatingResponseSchema(locale).array().parse(rows);
  }
}
