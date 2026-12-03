import { UserResponseSchema } from './user.response.schema';

describe('UserResponseSchema', () => {
  it('renames fullname to name, maps emailVerified and strips credentials', () => {
    expect(
      UserResponseSchema.parse({
        id: 'u-1',
        fullname: 'Nguyen Van A',
        email: 'a@example.com',
        phone: '0900000001',
        dob: new Date('2000-01-09T00:00:00.000Z'),
        avatarUrl: null,
        role: 'USER',
        emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
        passwordHash: 'must not leak',
        createdAt: new Date(),
      }),
    ).toEqual({
      id: 'u-1',
      name: 'Nguyen Van A',
      email: 'a@example.com',
      phone: '0900000001',
      dob: new Date('2000-01-09T00:00:00.000Z'),
      avatarUrl: null,
      role: 'USER',
      emailVerified: true,
    });
  });

  it('reports an unverified account when emailVerifiedAt is null', () => {
    expect(
      UserResponseSchema.parse({
        id: 'u-2',
        fullname: 'B',
        email: 'b@example.com',
        phone: null,
        dob: null,
        avatarUrl: 'https://img/x.png',
        role: 'ADMIN',
        emailVerifiedAt: null,
      }),
    ).toEqual({
      id: 'u-2',
      name: 'B',
      email: 'b@example.com',
      phone: null,
      dob: null,
      avatarUrl: 'https://img/x.png',
      role: 'ADMIN',
      emailVerified: false,
    });
  });
});
