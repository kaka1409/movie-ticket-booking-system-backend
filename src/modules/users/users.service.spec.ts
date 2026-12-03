import { UsersService } from './users.service';
import type { UsersRepository } from './users.repository';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

const USER_ID = 'user-1';

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    fullname: 'phan hoang quoc khanh',
    email: 'khanh@example.com',
    phone: '0777140905',
    dob: null,
    avatarUrl: null,
    role: 'USER',
    status: 'active',
    emailVerifiedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    passwordHash: 'hash',
    ...overrides,
  };
}

function harness() {
  const updates: { id: string; data: Record<string, unknown> }[] = [];
  const repository = {
    getById: () => Promise.resolve(userRow()),
    update: (id: string, data: Record<string, unknown>) => {
      updates.push({ id, data });
      return Promise.resolve(userRow({ dob: data.dob ?? null }));
    },
  };
  const service = new UsersService(
    repository as unknown as UsersRepository,
    null,
  );

  return { service, updates };
}

describe('UsersService.updateUserById', () => {
  it('converts a date-only dob string to a Date before persisting', async () => {
    const { service, updates } = harness();

    const result = await service.updateUserById(USER_ID, {
      dob: '2005-09-14',
    });

    expect(updates).toEqual([
      {
        id: USER_ID,
        data: { dob: new Date('2005-09-14T00:00:00.000Z') },
      },
    ]);
    expect(result.dob).toEqual(new Date('2005-09-14T00:00:00.000Z'));
  });
});
