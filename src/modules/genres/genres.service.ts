import { Injectable } from '@nestjs/common';
import { GenresRepository } from './genres.repository';
import { makeGenreResponseSchema } from './schemas/genre.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class GenresService {
  constructor(private readonly genresRepository: GenresRepository) {}

  async getActiveGenres(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.genresRepository.findActiveGenres();
    return makeGenreResponseSchema(locale).array().parse(rows);
  }
}
