import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { FoodRepository } from './food.repository';
import { GetFoodItemsDto } from './dto/get-food-items.dto';
import {
  FoodCategoryResponseSchema,
  makeFoodItemResponseSchema,
} from './schemas/food.response.schema';
import { AdminFoodItemResponseSchema } from './schemas/admin-food-item.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { CreateFoodItemDto } from './dto/create-food-item.dto';
import { UpdateFoodItemDto } from './dto/update-food-item.dto';
import { requireNotInUse } from './utils/snack-in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

const CATEGORY_LABELS: Record<string, { en: string; vn: string }> = {
  popcorn: { en: 'Popcorn', vn: 'Bắp rang' },
  drinks: { en: 'Drinks', vn: 'Đồ uống' },
  candy: { en: 'Candy', vn: 'Kẹo' },
};

const CATEGORY_ORDER = ['popcorn', 'drinks', 'candy'];

@Injectable()
export class FoodService {
  private readonly logger = new Logger(FoodService.name);

  constructor(
    private readonly foodRepository: FoodRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getAllFoodItems(query: GetFoodItemsDto) {
    const items = await this.foodRepository.getActiveItems(query.category);
    return makeFoodItemResponseSchema(resolveLocale(query.lang))
      .array()
      .parse(items);
  }

  async getAllFoodCategories(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.foodRepository.getCategories();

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

  // ─── Admin management (snack-step catalog) ────────────────────

  async getAdminFoodItems() {
    const items = await this.foodRepository.getItems();

    return Promise.all(
      items.map(async (item) =>
        AdminFoodItemResponseSchema.parse({
          ...item,
          price: Number(item.price),
          bookingCount: await this.foodRepository.getBookingFoodCount(item.id),
        }),
      ),
    );
  }

  async createFoodItem(dto: CreateFoodItemDto) {
    const created = await this.foodRepository.createItem({
      name: dto.name,
      category: dto.category,
      price: dto.price,
      ...(dto.image !== undefined && { image: dto.image }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateFoodNamespace();
    this.logger.log(
      `food item created: id=${created.id} category=${dto.category}`,
    );

    return AdminFoodItemResponseSchema.parse({
      ...created,
      price: Number(created.price),
      bookingCount: 0,
    });
  }

  async updateFoodItem(id: string, dto: UpdateFoodItemDto) {
    const item = await this.requireFoodItem(id);

    const updated = await this.foodRepository.updateItemById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.price !== undefined && { price: dto.price }),
      ...(dto.image !== undefined && { image: dto.image }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateFoodNamespace();
    this.logger.log(
      `food item updated: id=${id} name=${item.name} active=${updated.isActive}`,
    );

    return AdminFoodItemResponseSchema.parse({
      ...updated,
      price: Number(updated.price),
      bookingCount: await this.foodRepository.getBookingFoodCount(id),
    });
  }

  async deleteFoodItem(id: string) {
    const item = await this.requireFoodItem(id);

    const bookings = await this.foodRepository.getBookingFoodCount(id);
    requireNotInUse(bookings, 'Food item');

    await this.foodRepository.deleteItemById(id);
    await this.invalidateFoodNamespace();
    this.logger.log(`food item deleted: id=${id} name=${item.name}`);

    return { id, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireFoodItem(id: string) {
    const item = await this.foodRepository.getFoodItemById(id);
    if (!item) {
      throw new NotFoundException(`Food item with id ${id} not found`);
    }
    return item;
  }

  private invalidateFoodNamespace(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('food');
  }
}
