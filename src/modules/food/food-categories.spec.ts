import { FoodService } from './food.service';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

function service(categories: string[]) {
  const prisma = {
    foodItem: {
      findMany: (): Promise<{ category: string }[]> =>
        Promise.resolve(categories.map((category) => ({ category }))),
    },
  };
  return new FoodService(prisma as never);
}

describe('FoodService.getAllFoodCategories', () => {
  it('returns English labels by default', async () => {
    await expect(
      service(['drinks', 'popcorn', 'candy']).getAllFoodCategories(),
    ).resolves.toEqual([
      { id: 'popcorn', label: 'Popcorn' },
      { id: 'drinks', label: 'Drinks' },
      { id: 'candy', label: 'Candy' },
    ]);
  });

  it('returns Vietnamese labels for vn, capitalized fallback for unknown', async () => {
    await expect(
      service(['popcorn', 'sides']).getAllFoodCategories('vn'),
    ).resolves.toEqual([
      { id: 'popcorn', label: 'Bắp rang' },
      { id: 'sides', label: 'Sides' },
    ]);
  });
});
