import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { GetFoodItemsDto } from './dto/get-food-items.dto';

const CATEGORY_LABELS: Record<string, string> = {
  popcorn: 'Popcorn',
  drinks: 'Drinks',
  candy: 'Candy',
};

const CATEGORY_ORDER = ['popcorn', 'drinks', 'candy'];

@Injectable()
export class FoodService {
  constructor(private readonly prisma: PrismaService) {}

  getFoodItems(query: GetFoodItemsDto) {
    return this.prisma.foodItem
      .findMany({
        where: query.category ? { category: query.category } : undefined,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      })
      .then((items) =>
        items.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          price: Number(item.price),
          image: item.image,
        })),
      );
  }

  async getFoodCategories() {
    const rows = await this.prisma.foodItem.findMany({
      distinct: ['category'],
      select: { category: true },
    });

    return rows
      .map((row) => row.category)
      .sort(
        (a, b) =>
          (CATEGORY_ORDER.indexOf(a) + 1 || CATEGORY_ORDER.length + 1) -
          (CATEGORY_ORDER.indexOf(b) + 1 || CATEGORY_ORDER.length + 1),
      )
      .map((category) => ({
        id: category,
        label:
          CATEGORY_LABELS[category] ??
          category.charAt(0).toUpperCase() + category.slice(1),
      }));
  }
}
