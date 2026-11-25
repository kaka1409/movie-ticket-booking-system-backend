import { HttpStatus, UnauthorizedException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { sha256Hex } from 'src/common/utils/token-hash';
import { AuthService, REUSE_GRACE_MS } from './auth.service';

// @nestjs/config and @nestjs/jwt are ESM-only under jest — inject fakes.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));
// @nestjs/schedule is ESM-only too; the cron sweep is not under test here.
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_DAY_AT_2AM: '0 2 * * *' },
}));

const PRESENTED_COOKIE = 'presented-refresh-cookie';
const PRESENTED_HASH = sha256Hex(PRESENTED_COOKIE);

interface TokenRow {
  id: string;
  token: string;
  userId: string;
  expiresAt: Date;
  revoked: boolean;
  revokedAt: Date | null;
  createdAt: Date;
}

function tokenRow(overrides: Partial<TokenRow> = {}): TokenRow {
  return {
    id: 'rt-1',
    token: PRESENTED_HASH,
    userId: 'u-1',
    expiresAt: new Date(Date.now() + 60_000),
    revoked: false,
    revokedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

/** Fresh row on the pre-transaction read, `current` once the lock is held. */
function harness(options: {
  current: TokenRow | null;
  user?: Record<string, unknown>;
  /** Simulates the pre-transaction row being the stale one (advisory lock bypassed). */
  revokeCount?: number;
}) {
  const calls: string[] = [];
  const created: { token: string; userId: string }[] = [];
  let familyRevocations = 0;

  const repository = {
    withTransaction: <R>(fn: (client: unknown) => Promise<R>): Promise<R> =>
      fn({}),
    getRefreshToken: (): Promise<TokenRow | null> =>
      Promise.resolve(options.current),
    lockUserSessions: (): Promise<unknown> => {
      calls.push('lock');
      return Promise.resolve([]);
    },
    revokeTokenIfActive: (
      token: string,
      revokedAt: Date,
    ): Promise<{ count: number }> => {
      calls.push('revokeTokenIfActive');
      if (!options.current || options.current.revoked) {
        return Promise.resolve({ count: 0 });
      }
      if (options.revokeCount === 0) return Promise.resolve({ count: 0 });
      options.current = {
        ...options.current,
        revoked: true,
        revokedAt,
      };
      return Promise.resolve({ count: 1 });
    },
    createRefreshToken: (data: {
      token: string;
      userId: string;
    }): Promise<null> => {
      calls.push('createRefreshToken');
      created.push({ token: data.token, userId: data.userId });
      return Promise.resolve(null);
    },
    revokeAllActiveTokensForUser: (): Promise<{ count: number }> => {
      familyRevocations += 1;
      return Promise.resolve({ count: 1 });
    },
    getUserById: (): Promise<Record<string, unknown>> =>
      Promise.resolve(
        options.user ?? {
          id: 'u-1',
          fullname: 'Test User',
          email: 'user@prime.dev',
          phone: null,
          dob: null,
          avatarUrl: null,
          role: 'USER',
          status: 'active',
        },
      ),
  };

  const service = new AuthService(
    repository as unknown as import('./auth.repository').AuthRepository,
    {
      sign: () => 'access-token',
    } as unknown as import('@nestjs/jwt').JwtService,
    {
      get: () => '30d',
    } as unknown as import('@nestjs/config').ConfigService,
    {} as unknown as import('src/integrations/redis/redis-lock.service').RedisLockService,
  );

  return {
    service,
    calls,
    created,
    familyRevocations: () => familyRevocations,
  };
}

async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }
  throw new Error('expected the promise to reject');
}

describe('AuthService.rotateRefreshToken', () => {
  it('rotates a live token under the per-user lock and mints exactly one successor', async () => {
    const { service, calls, created, familyRevocations } = harness({
      current: tokenRow(),
    });

    const result = await service.rotateRefreshToken(PRESENTED_COOKIE);

    expect(result.accessToken).toBe('access-token');
    expect(result.refreshToken).not.toBe(PRESENTED_COOKIE);
    // Lock first, conditional revoke second, insert third.
    expect(calls).toEqual([
      'lock',
      'revokeTokenIfActive',
      'createRefreshToken',
    ]);
    expect(created).toEqual([
      { token: sha256Hex(result.refreshToken), userId: 'u-1' },
    ]);
    expect(familyRevocations()).toBe(0);
  });

  it('treats a repeat inside the grace window as a parallel refresh and keeps the family alive', async () => {
    // The loser of two simultaneous refreshes: the winner already wrote
    // `revoked_at` a moment ago.
    const { service, calls, created, familyRevocations } = harness({
      current: tokenRow({
        revoked: true,
        revokedAt: new Date(Date.now() - REUSE_GRACE_MS / 2),
      }),
    });

    const error = await catchError(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    );

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(created).toHaveLength(0);
    // No second token was minted and no session was killed.
    expect(calls).toEqual(['lock']);
    expect(familyRevocations()).toBe(0);
  });

  it('revokes every session when a revoked token is replayed outside the grace window', async () => {
    const { service, created, familyRevocations } = harness({
      current: tokenRow({
        revoked: true,
        revokedAt: new Date(Date.now() - REUSE_GRACE_MS - 1_000),
      }),
    });

    const error = await catchError(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    );

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(created).toHaveLength(0);
    expect(familyRevocations()).toBe(1);
  });

  it('treats a legacy revoked row without a timestamp as theft', async () => {
    const { service, familyRevocations } = harness({
      current: tokenRow({ revoked: true, revokedAt: null }),
    });

    await catchError(service.rotateRefreshToken(PRESENTED_COOKIE));

    expect(familyRevocations()).toBe(1);
  });

  it('loses cleanly when a competing rotation wins the conditional revoke', async () => {
    // The advisory lock makes this unreachable in production; if it ever
    // happens the answer must still be "someone else rotated", not a 2nd token.
    const { service, created, familyRevocations } = harness({
      current: tokenRow(),
      revokeCount: 0,
    });

    const error = await catchError(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    );

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(created).toHaveLength(0);
    expect(familyRevocations()).toBe(0);
  });

  it('refuses an expired token without minting a successor', async () => {
    const { service, created } = harness({
      current: tokenRow({ expiresAt: new Date(Date.now() - 1) }),
    });

    const error = await catchError(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    );

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(created).toHaveLength(0);
  });

  it('refuses an unknown token', async () => {
    const { service } = harness({ current: null });

    await expect(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.rotateRefreshToken('')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuses to mint a session for an account banned after the token was issued', async () => {
    const { service, created } = harness({
      current: tokenRow(),
      user: {
        id: 'u-1',
        fullname: 'Test User',
        email: 'user@prime.dev',
        phone: null,
        dob: null,
        avatarUrl: null,
        role: 'USER',
        status: 'banned',
      },
    });

    const error = await catchError(
      service.rotateRefreshToken(PRESENTED_COOKIE),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect((error as AppException).getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(created).toHaveLength(0);
  });
});
