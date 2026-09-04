import { PrismaClient } from '@prisma/client';

const SEAT_TYPES = [
  { name: 'Standard', basePrice: 90000 },
  { name: 'VIP', basePrice: 140000 },
  { name: 'SweetBox', basePrice: 280000 },
];

export async function seedSeatTypes(prisma: PrismaClient) {
  console.log('  Seeding seat types...');
  const seatTypeMap: Record<string, string> = {};

  for (const seatType of SEAT_TYPES) {
    const existing = await prisma.seatType.findFirst({ where: { name: seatType.name } });
    const record = existing
      ? await prisma.seatType.update({ where: { id: existing.id }, data: { basePrice: seatType.basePrice } })
      : await prisma.seatType.create({ data: seatType });
    seatTypeMap[seatType.name] = record.id;
  }

  console.log(`  ✓ ${SEAT_TYPES.length} seat types seeded`);
  return seatTypeMap;
}
