import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { GetFoodItemsDto } from './dto/get-food-items.dto';
import {
  FoodCategoryResponseSchema,
  makeFoodItemResponseSchema,
} from './dto/food.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

const CATEGORY_LABELS: Record<string, { en: string; vn: string }> = {
  popcorn: { en: 'Popcorn', vn: 'Bắp rang' },
  drinks: { en: 'Drinks', vn: 'Đồ uống' },
  candy: { en: 'Candy', vn: 'Kẹo' },
};

const CATEGORY_ORDER = ['popcorn', 'drinks', 'candy'];

@Injectable()
export class FoodService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllFoodItems(query: GetFoodItemsDto) {
    const items = await this.prisma.foodItem.findMany({
      where: query.category ? { category: query.category } : undefined,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    return makeFoodItemResponseSchema(resolveLocale(query.lang))
      .array()
      .parse(items);
  }

  async getAllFoodCategories(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.prisma.foodItem.findMany({
      distinct: ['category'],
      select: { category: true },
    });

    return FoodCategoryResponseSchema.array().parse(
      rows
        .map((row) => row.category)
        .sort(
          (a, b) =>
            (CATEGORY_ORDER.indexOf(a) + 1 || CATEGORY_ORDER.length + 1) -
            (CATEGORY_ORDER.indexOf(b) + 1 || CATEGORY_ORDER.length + 1),
        )
        .map((category) => ({
          id: category,
          label:
            CATEGORY_LABELS[category]?.[locale] ??
            category.charAt(0).toUpperCase() + category.slice(1),
        })),
    );
  }
}
