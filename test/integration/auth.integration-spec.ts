import { PrismaService } from '../../src/database/prisma/prisma.service';
import { AuthRepository } from '../../src/modules/auth/auth.repository';
import { createPrismaService, resetDb, seedUser } from './helpers';

/**
 * Auth repository against real Postgres: email lookup case semantics (the
 * normalization contract lives in the service layer, the column is exact),
 * refresh-token revocation and single-use email-token rotation/consume.
 */
describe('AuthRepository (integration)', () => {
  let prisma: PrismaService;
  let repository: AuthRepository;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    repository = new AuthRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  it('getUserByEmail is exact-match: a differently-cased probe misses', async () => {
    // The service lowercases before lookup; this documents that the column
    // itself is case-sensitive, so a mixed-case stored row would NOT match a
    // normalized query. Emails are expected to be stored lowercase.
    const user = await seedUser(prisma, { email: 'Mixed.Case@Test.Local' });

    const exact = await repository.getUserByEmail('Mixed.Case@Test.Local');
    expect(exact?.id).toBe(user.id);

    const lowercased = await repository.getUserByEmail('mixed.case@test.local');
    expect(lowercased).toBeNull();

    const uppercased = await repository.getUserByEmail('MIXED.CASE@TEST.LOCAL');
    expect(uppercased).toBeNull();
  });

  it('revokeAllActiveTokensForUser kills every live session, keeps dead ones', async () => {
    const user = await seedUser(prisma);
    const other = await seedUser(prisma);
    const future = new Date(Date.now() + 3600_000);

    await prisma.refreshToken.createMany({
      data: [
        { token: 'live-1', userId: user.id, expiresAt: future },
        { token: 'live-2', userId: user.id, expiresAt: future },
        {
          token: 'already-dead',
          userId: user.id,
          expiresAt: future,
          revoked: true,
          revokedAt: new Date(),
        },
        { token: 'other-user', userId: other.id, expiresAt: future },
      ],
    });

    const result = await repository.revokeAllActiveTokensForUser(user.id);
    expect(result.count).toBe(2);

    const rows = await prisma.refreshToken.findMany({
      orderBy: { token: 'asc' },
    });
    const byToken = new Map(rows.map((row) => [row.token, row]));
    expect(byToken.get('live-1')?.revoked).toBe(true);
    expect(byToken.get('live-1')?.revokedAt).not.toBeNull();
    expect(byToken.get('live-2')?.revoked).toBe(true);
    expect(byToken.get('other-user')?.revoked).toBe(false);
    // Already-revoked row keeps its original revokedAt (not re-stamped).
    expect(byToken.get('already-dead')?.revoked).toBe(true);
  });

  it('rotateEmailTokensForUser retires only live tokens of that purpose', async () => {
    const user = await seedUser(prisma);
    const other = await seedUser(prisma);
    const future = new Date(Date.now() + 3600_000);
    const usedAt = new Date();

    await prisma.emailToken.createMany({
      data: [
        {
          userId: user.id,
          purpose: 'VERIFY_EMAIL',
          tokenHash: 'live-verify-1',
          expiresAt: future,
        },
        {
          userId: user.id,
          purpose: 'VERIFY_EMAIL',
          tokenHash: 'live-verify-2',
          expiresAt: future,
        },
        {
          userId: user.id,
          purpose: 'VERIFY_EMAIL',
          tokenHash: 'spent-verify',
          expiresAt: future,
          usedAt: new Date(Date.now() - 1000),
        },
        {
          userId: user.id,
          purpose: 'RESET_PASSWORD',
          tokenHash: 'live-reset',
          expiresAt: future,
        },
        {
          userId: other.id,
          purpose: 'VERIFY_EMAIL',
          tokenHash: 'other-user-verify',
          expiresAt: future,
        },
      ],
    });

    const result = await repository.rotateEmailTokensForUser(
      user.id,
      'VERIFY_EMAIL',
      usedAt,
    );

    expect(result.count).toBe(2);
    const rows = await prisma.emailToken.findMany();
    const byHash = new Map(rows.map((row) => [row.tokenHash, row]));
    expect(byHash.get('live-verify-1')?.usedAt?.getTime()).toBe(
      usedAt.getTime(),
    );
    expect(byHash.get('live-verify-2')?.usedAt?.getTime()).toBe(
      usedAt.getTime(),
    );
    // Other purpose, already-used and other users' tokens are untouched.
    expect(byHash.get('live-reset')?.usedAt).toBeNull();
    expect(byHash.get('other-user-verify')?.usedAt).toBeNull();
    expect(byHash.get('spent-verify')?.usedAt?.getTime()).not.toBe(
      usedAt.getTime(),
    );
  });

  it('consumeEmailToken is single-use and honours purpose + expiry in SQL', async () => {
    const user = await seedUser(prisma);
    const now = new Date();
    const future = new Date(now.getTime() + 3600_000);

    const live = await prisma.emailToken.create({
      data: {
        userId: user.id,
        purpose: 'VERIFY_EMAIL',
        tokenHash: 'consume-live',
        expiresAt: future,
      },
    });
    const expired = await prisma.emailToken.create({
      data: {
        userId: user.id,
        purpose: 'VERIFY_EMAIL',
        tokenHash: 'consume-expired',
        expiresAt: new Date(now.getTime() - 1000),
      },
    });
    const wrongPurpose = await prisma.emailToken.create({
      data: {
        userId: user.id,
        purpose: 'RESET_PASSWORD',
        tokenHash: 'consume-wrong-purpose',
        expiresAt: future,
      },
    });

    // Wrong purpose must not consume even a live token.
    const wrongPurposeResult = await repository.consumeEmailToken(
      wrongPurpose.id,
      'VERIFY_EMAIL',
      now,
    );
    expect(wrongPurposeResult.count).toBe(0);

    // Expired token is dead even for the right purpose.
    const expiredResult = await repository.consumeEmailToken(
      expired.id,
      'VERIFY_EMAIL',
      now,
    );
    expect(expiredResult.count).toBe(0);

    const first = await repository.consumeEmailToken(
      live.id,
      'VERIFY_EMAIL',
      now,
    );
    expect(first.count).toBe(1);

    // Replay loses: usedAt is no longer null.
    const replay = await repository.consumeEmailToken(
      live.id,
      'VERIFY_EMAIL',
      now,
    );
    expect(replay.count).toBe(0);

    const row = await prisma.emailToken.findUniqueOrThrow({
      where: { id: live.id },
    });
    expect(row.usedAt?.getTime()).toBe(now.getTime());
  });
});
