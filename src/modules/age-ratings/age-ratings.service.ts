import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { pickLocaleText, resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class AgeRatingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active age ratings for filter options — sorted by sortOrder, then name. */
  async getActiveAgeRatings(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.prisma.ageRating.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
    return rows.map((row) => ({
      id: row.id,
      name: pickLocaleText(row.name, row.nameVi, locale, row.name),
    }));
  }
}
