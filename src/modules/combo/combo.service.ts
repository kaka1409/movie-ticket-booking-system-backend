import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { makeComboResponseSchema } from './dto/combo.response.schema';

@Injectable()
export class ComboService {
  constructor(private readonly prisma: PrismaService) {}

  /** All combos in creation order. Prices as plain numbers. */
  async getAllCombos(query: LangQueryDto) {
    const combos = await this.prisma.combo.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return makeComboResponseSchema(resolveLocale(query.lang))
      .array()
      .parse(combos);
  }
}
