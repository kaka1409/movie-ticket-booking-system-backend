import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class FoodRepository {
  constructor(private readonly prisma: PrismaService) {}

  findItems(category?: string) {
    return this.prisma.foodItem.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  findCategories() {
    return this.prisma.foodItem.findMany({
      distinct: ['category'],
      select: { category: true },
    });
  }
}
