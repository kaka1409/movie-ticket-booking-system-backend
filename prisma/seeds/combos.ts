import { PrismaClient } from '@prisma/client';

const COMBOS = [
  { name: "Couple's Combo", description: '1 Large Popcorn, 2 Regular Sodas', price: 180000, image: '/images/snack/couples.png', tag: 'Couple' },
  { name: 'Family Pack', description: '2 Large Popcorns, 4 Regular Sodas, 2 Candy items', price: 320000, image: '/images/snack/family.png', tag: 'Family' },
  { name: 'Solo Snack', description: '1 Regular Popcorn, 1 Regular Soda', price: 120000, image: '/images/snack/solo.png', tag: 'Solo' },
  { name: "Kid's Box", description: '1 Small Popcorn', price: 95000, image: '/images/snack/kids.png', tag: 'Kids' },
];

export async function seedCombos(prisma: PrismaClient) {
  console.log('  Seeding combos...');
  for (const combo of COMBOS) {
    const existing = await prisma.combo.findFirst({ where: { name: combo.name } });
    if (!existing) {
      await prisma.combo.create({ data: combo });
    }
  }
  console.log(`  ✓ ${COMBOS.length} combos seeded`);
}
