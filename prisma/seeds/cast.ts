import { PrismaClient } from '@prisma/client';

const CAST_MEMBERS = [
  { name: 'Matthew McConaughey', imageUrl: 'https://i.pravatar.cc/150?u=mcconaughey' },
  { name: 'Anne Hathaway', imageUrl: 'https://i.pravatar.cc/150?u=hathaway' },
  { name: 'Robert Downey Jr.', imageUrl: 'https://i.pravatar.cc/150?u=rdj' },
  { name: 'Chris Evans', imageUrl: 'https://i.pravatar.cc/150?u=evans' },
  { name: 'Scarlett Johansson', imageUrl: 'https://i.pravatar.cc/150?u=johansson' },
  { name: 'Joaquin Phoenix', imageUrl: 'https://i.pravatar.cc/150?u=phoenix' },
  { name: 'Leonardo DiCaprio', imageUrl: 'https://i.pravatar.cc/150?u=dicaprio' },
  { name: 'Cillian Murphy', imageUrl: 'https://i.pravatar.cc/150?u=murphy' },
  { name: 'Christian Bale', imageUrl: 'https://i.pravatar.cc/150?u=bale' },
  { name: 'Heath Ledger', imageUrl: 'https://i.pravatar.cc/150?u=ledger' },
  { name: 'Emily Blunt', imageUrl: 'https://i.pravatar.cc/150?u=blunt' },
  { name: 'Tom Holland', imageUrl: 'https://i.pravatar.cc/150?u=holland' },
];

export const CAST_MAP: Record<string, { name: string; roleName?: string }[]> = {
  interstellar: [
    { name: 'Matthew McConaughey', roleName: 'Cooper' },
    { name: 'Anne Hathaway', roleName: 'Brand' },
  ],
  avengers: [
    { name: 'Robert Downey Jr.', roleName: 'Iron Man' },
    { name: 'Chris Evans', roleName: 'Captain America' },
    { name: 'Scarlett Johansson', roleName: 'Black Widow' },
  ],
  joker: [
    { name: 'Joaquin Phoenix', roleName: 'Arthur Fleck' },
  ],
  inception: [
    { name: 'Leonardo DiCaprio', roleName: 'Cobb' },
  ],
  'the-dark-knight': [
    { name: 'Christian Bale', roleName: 'Batman' },
    { name: 'Heath Ledger', roleName: 'Joker' },
  ],
  oppenheimer: [
    { name: 'Cillian Murphy', roleName: 'Oppenheimer' },
    { name: 'Emily Blunt', roleName: 'Kitty Oppenheimer' },
  ],
};

export async function seedCast(prisma: PrismaClient) {
  console.log('  Seeding cast members...');
  const castMap: Record<string, string> = {};

  for (const cast of CAST_MEMBERS) {
    const existing = await prisma.castMember.findFirst({ where: { name: cast.name } });
    const record = existing
      ? await prisma.castMember.update({ where: { id: existing.id }, data: { imageUrl: cast.imageUrl } })
      : await prisma.castMember.create({ data: cast });
    castMap[cast.name] = record.id;
  }

  console.log(`  ✓ ${CAST_MEMBERS.length} cast members seeded`);
  return castMap;
}
