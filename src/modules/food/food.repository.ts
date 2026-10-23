import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class FoodRepository {
  constructor(private readonly prisma: PrismaService) {}

  getItems(category?: string) {
    return this.prisma.foodItem.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  getCategories() {
    return this.prisma.foodItem.findMany({
      distinct: ['category'],
      select: { category: true },
    });
  }
}
