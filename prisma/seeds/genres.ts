import { PrismaClient } from '@prisma/client';

const GENRES = [
  { name: 'Action' },
  { name: 'Adventure' },
  { name: 'Comedy' },
  { name: 'Drama' },
  { name: 'Horror' },
  { name: 'Romance' },
  { name: 'Sci-Fi' },
  { name: 'Thriller' },
];

export async function seedGenres(prisma: PrismaClient) {
  console.log('  Seeding genres...');
  for (const genre of GENRES) {
    await prisma.genre.upsert({
      where: { name: genre.name },
      update: {},
      create: genre,
    });
  }
  console.log(`  ✓ ${GENRES.length} genres seeded`);
}
