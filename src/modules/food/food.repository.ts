import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class FoodRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Public snack step: active items only. */
  getActiveItems(category?: string) {
    return this.prisma.foodItem.findMany({
      where: { isActive: true, ...(category ? { category } : {}) },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  getItems(category?: string) {
    return this.prisma.foodItem.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { bookings: true } } },
    });
  }

  /** Categories are derived (no table): distinct labels of the active items. */
  getCategories() {
    return this.prisma.foodItem.findMany({
      where: { isActive: true },
      distinct: ['category'],
      select: { category: true },
    });
  }

  getFoodItemById(id: string) {
    return this.prisma.foodItem.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });
  }

  getBookingFoodCount(foodItemId: string) {
    return this.prisma.bookingFood.count({ where: { foodItemId } });
  }

  createItem(data: Prisma.FoodItemCreateInput) {
    return this.prisma.foodItem.create({ data });
  }

  updateItemById(id: string, data: Prisma.FoodItemUpdateInput) {
    return this.prisma.foodItem.update({ where: { id }, data });
  }

  deleteItemById(id: string) {
    return this.prisma.foodItem.delete({ where: { id } });
  }
}
