import 'dotenv/config';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

config({ path: '.env.local' });

import { seedUsers } from './seeds/users';
import { seedGenres } from './seeds/genres';
import { seedCast } from './seeds/cast';
import { seedMovies } from './seeds/movies';
import { seedCinemas } from './seeds/cinemas';
import { seedSeatTypes } from './seeds/seat-types';
import { seedRoomSeatConfig } from './seeds/room-seat-config';
import { seedShowtimes } from './seeds/showtimes';
import { seedCombos } from './seeds/combos';
import { seedFoodItems } from './seeds/food-items';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Seeding database...\n');

  await seedUsers(prisma);
  await seedGenres(prisma);
  const castMap = await seedCast(prisma);
  const movieMap = await seedMovies(prisma, castMap);
  const rooms = await seedCinemas(prisma);
  const seatTypeMap = await seedSeatTypes(prisma);
  await seedRoomSeatConfig(prisma, rooms, seatTypeMap);
  await seedShowtimes(prisma, movieMap, rooms);
  await seedCombos(prisma);
  await seedFoodItems(prisma);

  console.log('\n✅ Database seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
