import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

const USERS = [
  {
    email: 'admin@primseat.com',
    fullname: 'Admin',
    password: 'password123',
    phone: '0901234567',
    role: 'ADMIN',
  },
  {
    email: 'user1@example.com',
    fullname: 'Nguyen Van A',
    password: 'password123',
    phone: '0912345678',
    dob: '1995-03-15',
    role: 'USER',
  },
  {
    email: 'user2@example.com',
    fullname: 'Tran Thi B',
    password: 'password123',
    phone: '0923456789',
    dob: '1998-07-22',
    role: 'USER',
  },
];

export async function seedUsers(prisma: PrismaClient) {
  console.log('  Seeding users...');
  for (const user of USERS) {
    const passwordHash = await bcrypt.hash(user.password, SALT_ROUNDS);
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        email: user.email,
        fullname: user.fullname,
        passwordHash,
        phone: user.phone,
        dob: user.dob ? new Date(user.dob) : undefined,
        role: user.role,
      },
    });
  }
  console.log(`  ✓ ${USERS.length} users seeded`);
}
