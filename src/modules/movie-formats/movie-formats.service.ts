import { Injectable } from '@nestjs/common';
import { MovieFormatsRepository } from './movie-formats.repository';
import { makeMovieFormatResponseSchema } from './schemas/movie-format.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class MovieFormatsService {
  constructor(
    private readonly movieFormatsRepository: MovieFormatsRepository,
  ) {}

  async getActiveFormats(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.movieFormatsRepository.findActiveFormats();
    return makeMovieFormatResponseSchema(locale).array().parse(rows);
  }
}
