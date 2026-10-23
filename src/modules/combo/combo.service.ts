import { Injectable } from '@nestjs/common';
import { ComboRepository } from './combo.repository';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { makeComboResponseSchema } from './schemas/combo.response.schema';

@Injectable()
export class ComboService {
  constructor(private readonly comboRepository: ComboRepository) {}

  async getAllCombos(query: LangQueryDto) {
    const combos = await this.comboRepository.getCombos();
    return makeComboResponseSchema(resolveLocale(query.lang))
      .array()
      .parse(combos);
  }
}
