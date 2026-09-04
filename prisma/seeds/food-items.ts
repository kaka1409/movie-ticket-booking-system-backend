import { PrismaClient } from '@prisma/client';

const FOOD_ITEMS = [
  { name: 'Regular Popcorn', category: 'popcorn', price: 50000, image: '/images/snack/pop-regular.jpg' },
  { name: 'Large Popcorn', category: 'popcorn', price: 75000, image: '/images/snack/pop-large.jpg' },
  { name: 'Caramel Popcorn', category: 'popcorn', price: 85000, image: '/images/snack/pop-caramel.jpg' },
  { name: 'Cola', category: 'drinks', price: 35000, image: '/images/snack/drink-cola.jpeg' },
  { name: 'Mineral Water', category: 'drinks', price: 25000, image: '/images/snack/drink-water.png' },
  { name: 'Orange Juice', category: 'drinks', price: 45000, image: '/images/snack/drink-juice.jpg' },
  { name: 'Gummy Bears', category: 'candy', price: 45000, image: '/images/snack/candy-gummy.jpg' },
  { name: 'Chocolate', category: 'candy', price: 55000, image: '/images/snack/candy-choco.jpg' },
];

export async function seedFoodItems(prisma: PrismaClient) {
  console.log('  Seeding food items...');
  for (const food of FOOD_ITEMS) {
    const existing = await prisma.foodItem.findFirst({ where: { name: food.name } });
    if (!existing) {
      await prisma.foodItem.create({ data: food });
    }
  }
  console.log(`  ✓ ${FOOD_ITEMS.length} food items seeded`);
}
