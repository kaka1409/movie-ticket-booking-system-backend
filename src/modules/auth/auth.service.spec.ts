import { HttpStatus, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { sha256Hex } from 'src/common/utils/token-hash';
import { EmailTokenPurpose } from 'src/generated/prisma/client';
import { AuthService, REUSE_GRACE_MS } from './auth.service';
import { verifyGoogleIdToken } from './utils/google-id-token.util';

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
// Google JWKS verification hits the network — the flow under test is the
// upsert/session logic, so the verifier itself is mocked per-case.
jest.mock('./utils/google-id-token.util', () => ({
  verifyGoogleIdToken: jest.fn(),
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
          emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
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
    {
      sendEmail: () => Promise.resolve({ success: true }),
    } as unknown as import('src/integrations/mail/mail.service').MailService,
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
        emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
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

// ─── Email verification / password reset ───────────────────────

interface EmailTokenRow {
  id: string;
  userId: string;
  purpose: string;
  tokenHash: string;
  newEmail: string | null;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

function emailTokenRow(overrides: Partial<EmailTokenRow> = {}): EmailTokenRow {
  return {
    id: 'et-1',
    userId: 'u-1',
    purpose: EmailTokenPurpose.VERIFY_EMAIL,
    tokenHash: '',
    newEmail: null,
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u-1',
    fullname: 'Test User',
    email: 'user@prime.dev',
    phone: null,
    dob: null,
    avatarUrl: null,
    role: 'USER',
    status: 'active',
    emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    passwordHash: '',
    ...overrides,
  };
}

/** Repository + mail fakes for the email-token flows and the login gate. */
function mailHarness(options: {
  user?: Record<string, unknown> | null;
  /** getUserById target; defaults to `user`. */
  userById?: Record<string, unknown> | null;
  /** getUserByEmail target; defaults to `user`. */
  userByEmail?: Record<string, unknown> | null;
  /** getUserByGoogleSub target for the Google sign-in flow. */
  userByGoogleSub?: Record<string, unknown> | null;
  /** Simulate GOOGLE_CLIENT_ID* being unset. */
  noGoogleConfig?: boolean;
  emailToken?: EmailTokenRow | null;
  consumeCount?: number;
  mailResult?: { success: true } | { success: false; error: string };
}) {
  const calls: string[] = [];
  const sentMails: { to: string; text: string }[] = [];
  const createdTokens: {
    userId: string;
    purpose: string;
    tokenHash: string;
    newEmail?: string;
    expiresAt: Date;
  }[] = [];
  const passwordHashWrites: string[] = [];
  const emailWrites: { userId: string; email: string }[] = [];
  const createdUsers: Record<string, unknown>[] = [];
  const googleLinks: { userId: string; googleSub: string }[] = [];
  let passwordUpdates = 0;
  let sessionRevocations = 0;
  let verifiedStamps = 0;
  let emailUpdates = 0;

  const repository = {
    withTransaction: <R>(fn: (client: unknown) => Promise<R>): Promise<R> =>
      fn({}),
    getUserByEmail: (): Promise<Record<string, unknown> | null> =>
      Promise.resolve(
        options.userByEmail !== undefined
          ? options.userByEmail
          : (options.user ?? null),
      ),
    getUserById: (): Promise<Record<string, unknown> | null> =>
      Promise.resolve(
        options.userById !== undefined
          ? options.userById
          : (options.user ?? null),
      ),
    updateUserEmailAndVerify: (
      userId: string,
      email: string,
    ): Promise<null> => {
      calls.push('updateUserEmailAndVerify');
      emailWrites.push({ userId, email });
      emailUpdates += 1;
      return Promise.resolve(null);
    },
    getUserByGoogleSub: (): Promise<Record<string, unknown> | null> =>
      Promise.resolve(options.userByGoogleSub ?? null),
    linkGoogleSub: (
      userId: string,
      googleSub: string,
    ): Promise<Record<string, unknown>> => {
      calls.push('linkGoogleSub');
      googleLinks.push({ userId, googleSub });
      const base = options.userByEmail ?? userRow();
      return Promise.resolve({ ...base, id: userId, googleSub });
    },
    createUser: (
      data: Record<string, unknown>,
    ): Promise<Record<string, unknown>> => {
      calls.push('createUser');
      createdUsers.push(data);
      return Promise.resolve({
        id: 'u-new',
        role: 'USER',
        status: 'active',
        phone: null,
        dob: null,
        avatarUrl: null,
        emailVerifiedAt: null,
        ...data,
      });
    },
    createEmailToken: (data: {
      userId: string;
      purpose: string;
      tokenHash: string;
      newEmail?: string;
      expiresAt: Date;
    }): Promise<null> => {
      calls.push('createEmailToken');
      createdTokens.push(data);
      return Promise.resolve(null);
    },
    getEmailTokenByHash: (): Promise<EmailTokenRow | null> =>
      Promise.resolve(options.emailToken ?? null),
    consumeEmailToken: (): Promise<{ count: number }> => {
      calls.push('consumeEmailToken');
      return Promise.resolve({ count: options.consumeCount ?? 1 });
    },
    markEmailVerified: (): Promise<{ count: number }> => {
      calls.push('markEmailVerified');
      verifiedStamps += 1;
      return Promise.resolve({ count: 1 });
    },
    rotateEmailTokensForUser: (): Promise<{ count: number }> => {
      calls.push('rotateEmailTokensForUser');
      return Promise.resolve({ count: 1 });
    },
    updateUserPasswordHash: (
      _userId: string,
      passwordHash: string,
    ): Promise<null> => {
      calls.push('updateUserPasswordHash');
      passwordHashWrites.push(passwordHash);
      passwordUpdates += 1;
      return Promise.resolve(null);
    },
    revokeAllActiveTokensForUser: (): Promise<{ count: number }> => {
      calls.push('revokeAllActiveTokensForUser');
      sessionRevocations += 1;
      return Promise.resolve({ count: 1 });
    },
    createRefreshToken: (): Promise<null> => Promise.resolve(null),
  };

  const mail = {
    sendEmail: (input: { to: string; text: string }): Promise<unknown> => {
      sentMails.push({ to: input.to, text: input.text });
      return Promise.resolve(options.mailResult ?? { success: true });
    },
  };

  const service = new AuthService(
    repository as unknown as import('./auth.repository').AuthRepository,
    {
      sign: () => 'access-token',
    } as unknown as import('@nestjs/jwt').JwtService,
    {
      get: (key: string) => {
        if (key === 'FE_BASE_URL') return 'http://fe.test';
        if (key.startsWith('ADMIN_')) return undefined;
        if (key === 'GOOGLE_CLIENT_ID') {
          return options.noGoogleConfig ? undefined : 'google-client-id';
        }
        if (key === 'GOOGLE_CLIENT_IDS') return undefined;
        return '30d';
      },
    } as unknown as import('@nestjs/config').ConfigService,
    {
      withLock: (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
        fn(),
    } as unknown as import('src/integrations/redis/redis-lock.service').RedisLockService,
    mail as unknown as import('src/integrations/mail/mail.service').MailService,
  );

  return {
    service,
    calls,
    sentMails,
    createdTokens,
    createdUsers,
    googleLinks,
    passwordHashWrites,
    emailWrites,
    passwordUpdates: () => passwordUpdates,
    sessionRevocations: () => sessionRevocations,
    verifiedStamps: () => verifiedStamps,
    emailUpdates: () => emailUpdates,
  };
}

const RAW_TOKEN = 'a'.repeat(64);
const RAW_TOKEN_HASH = sha256Hex(RAW_TOKEN);

function tokenFromMailText(text: string): string {
  const match = /token=([0-9a-f]{64})/.exec(text);
  if (!match) throw new Error('no token in mail text');
  return match[1];
}

describe('AuthService.verifyEmail', () => {
  it('consumes the token and stamps emailVerifiedAt inside one transaction', async () => {
    const { service, calls, verifiedStamps } = mailHarness({
      emailToken: emailTokenRow({ tokenHash: RAW_TOKEN_HASH }),
    });

    const result = await service.verifyEmail({ token: RAW_TOKEN });

    expect(result).toEqual({ message: 'Email verified successfully' });
    expect(calls).toEqual(['consumeEmailToken', 'markEmailVerified']);
    expect(verifiedStamps()).toBe(1);
  });

  it('answers 400 EMAIL_TOKEN_INVALID when the consume loses the race', async () => {
    const { service, verifiedStamps } = mailHarness({
      emailToken: emailTokenRow({ tokenHash: RAW_TOKEN_HASH }),
      consumeCount: 0,
    });

    const error = await catchError(service.verifyEmail({ token: RAW_TOKEN }));

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_TOKEN_INVALID);
    expect((error as AppException).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(verifiedStamps()).toBe(0);
  });

  it('answers 400 for an unknown token and for a wrong-purpose token', async () => {
    const unknown = mailHarness({ emailToken: null });
    const wrongPurpose = mailHarness({
      emailToken: emailTokenRow({
        tokenHash: RAW_TOKEN_HASH,
        purpose: EmailTokenPurpose.RESET_PASSWORD,
      }),
    });

    for (const { service } of [unknown, wrongPurpose]) {
      const error = await catchError(service.verifyEmail({ token: RAW_TOKEN }));
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe(
        ERROR_CODES.EMAIL_TOKEN_INVALID,
      );
    }
  });
});

describe('AuthService.resendVerification', () => {
  it('always answers 200 and stays silent for an unknown email', async () => {
    const { service, calls, sentMails } = mailHarness({ user: null });

    const result = await service.resendVerification({
      email: 'ghost@prime.dev',
    });

    expect(result.message).toContain('unverified account');
    expect(calls).toEqual([]);
    expect(sentMails).toHaveLength(0);
  });

  it('stays silent for an already-verified account', async () => {
    const { service, calls, sentMails } = mailHarness({ user: userRow() });

    await service.resendVerification({ email: 'user@prime.dev' });

    expect(calls).toEqual([]);
    expect(sentMails).toHaveLength(0);
  });

  it('rotates old tokens, mints a fresh VERIFY_EMAIL token and sends the link', async () => {
    const { service, calls, createdTokens, sentMails } = mailHarness({
      user: userRow({ emailVerifiedAt: null }),
    });

    await service.resendVerification({ email: 'user@prime.dev' });

    expect(calls).toEqual(['rotateEmailTokensForUser', 'createEmailToken']);
    expect(createdTokens).toHaveLength(1);
    expect(createdTokens[0].purpose).toBe(EmailTokenPurpose.VERIFY_EMAIL);
    const raw = tokenFromMailText(sentMails[0].text);
    expect(createdTokens[0].tokenHash).toBe(sha256Hex(raw));
    // 24h TTL
    expect(createdTokens[0].expiresAt.getTime() - Date.now()).toBeGreaterThan(
      23 * 60 * 60 * 1000,
    );
    expect(sentMails[0].to).toBe('user@prime.dev');
  });
});

describe('AuthService.forgotPassword', () => {
  it('always answers 200 and stays silent for an unknown email', async () => {
    const { service, calls, sentMails } = mailHarness({ user: null });

    const result = await service.forgotPassword({ email: 'ghost@prime.dev' });

    expect(result.message).toContain('password reset link');
    expect(calls).toEqual([]);
    expect(sentMails).toHaveLength(0);
  });

  it('rotates RESET_PASSWORD tokens and sends the reset link for a known email', async () => {
    const { service, calls, createdTokens, sentMails } = mailHarness({
      user: userRow(),
    });

    await service.forgotPassword({ email: 'user@prime.dev' });

    expect(calls).toEqual(['rotateEmailTokensForUser', 'createEmailToken']);
    expect(createdTokens[0].purpose).toBe(EmailTokenPurpose.RESET_PASSWORD);
    const raw = tokenFromMailText(sentMails[0].text);
    expect(createdTokens[0].tokenHash).toBe(sha256Hex(raw));
    // 1h TTL
    expect(createdTokens[0].expiresAt.getTime() - Date.now()).toBeLessThan(
      2 * 60 * 60 * 1000,
    );
  });
});

describe('AuthService.resetPassword', () => {
  it('consumes the token, verifies the email, writes the new hash and revokes sessions in one transaction', async () => {
    const {
      service,
      calls,
      passwordUpdates,
      sessionRevocations,
      verifiedStamps,
    } = mailHarness({
      emailToken: emailTokenRow({
        tokenHash: RAW_TOKEN_HASH,
        purpose: EmailTokenPurpose.RESET_PASSWORD,
      }),
    });

    const result = await service.resetPassword({
      token: RAW_TOKEN,
      password: 'NewPass@123',
    });

    expect(result).toEqual({ message: 'Password reset successfully' });
    expect(calls).toEqual([
      'consumeEmailToken',
      'markEmailVerified',
      'updateUserPasswordHash',
      'revokeAllActiveTokensForUser',
    ]);
    expect(verifiedStamps()).toBe(1);
    expect(passwordUpdates()).toBe(1);
    expect(sessionRevocations()).toBe(1);
  });

  it('answers 400 EMAIL_TOKEN_INVALID and touches nothing when the consume loses', async () => {
    const { service, passwordUpdates, sessionRevocations } = mailHarness({
      emailToken: emailTokenRow({
        tokenHash: RAW_TOKEN_HASH,
        purpose: EmailTokenPurpose.RESET_PASSWORD,
      }),
      consumeCount: 0,
    });

    const error = await catchError(
      service.resetPassword({ token: RAW_TOKEN, password: 'NewPass@123' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_TOKEN_INVALID);
    expect(passwordUpdates()).toBe(0);
    expect(sessionRevocations()).toBe(0);
  });
});

describe('AuthService.login email gate', () => {
  const PASSWORD = 'Password@123';

  async function loginHarness(userOverrides: Record<string, unknown>) {
    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    const { service } = mailHarness({
      user: userRow({ passwordHash, ...userOverrides }),
    });
    return service;
  }

  it('rejects a verified-password login for an unverified account with 403 EMAIL_NOT_VERIFIED', async () => {
    const service = await loginHarness({ emailVerifiedAt: null });

    const error = await catchError(
      service.login({ email: 'user@prime.dev', password: PASSWORD }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect((error as AppException).getStatus()).toBe(HttpStatus.FORBIDDEN);
  });

  it('still answers INVALID_CREDENTIALS for a wrong password on an unverified account', async () => {
    const service = await loginHarness({ emailVerifiedAt: null });

    const error = await catchError(
      service.login({ email: 'user@prime.dev', password: 'Wrong@123' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
  });

  it('logs in a verified account and exposes emailVerified on the user payload', async () => {
    const service = await loginHarness({});

    const result = await service.login({
      email: 'user@prime.dev',
      password: PASSWORD,
    });

    expect(result.accessToken).toBe('access-token');
    expect(result.user.emailVerified).toBe(true);
  });
});

// ─── Admin bootstrap (env-seeded) ───────────────────────────────

const ADMIN_ENV = {
  ADMIN_EMAIL: 'root@prime.dev',
  ADMIN_PASSWORD: 'Admin@123',
  ADMIN_FULLNAME: 'Root Admin',
};

function bootstrapHarness(
  env: Record<string, string | undefined>,
  options: {
    existing?: Record<string, unknown> | null;
    failLookup?: boolean;
    adminCount?: number;
  } = {},
) {
  const calls: string[] = [];
  const created: Record<string, unknown>[] = [];
  const promoted: { userId: string; data: Record<string, unknown> }[] = [];

  const repository = {
    getUserByEmail: (): Promise<Record<string, unknown> | null> => {
      if (options.failLookup) return Promise.reject(new Error('db down'));
      return Promise.resolve(options.existing ?? null);
    },
    createUser: (
      data: Record<string, unknown>,
    ): Promise<Record<string, unknown>> => {
      calls.push('createUser');
      created.push(data);
      return Promise.resolve({ id: 'u-admin', ...data });
    },
    promoteUserToAdmin: (
      userId: string,
      data: Record<string, unknown>,
    ): Promise<null> => {
      calls.push('promoteUserToAdmin');
      promoted.push({ userId, data });
      return Promise.resolve(null);
    },
    countAdmins: (): Promise<number> =>
      Promise.resolve(options.adminCount ?? 0),
  };

  const service = new AuthService(
    repository as unknown as import('./auth.repository').AuthRepository,
    {} as unknown as import('@nestjs/jwt').JwtService,
    {
      get: (key: string) => env[key],
    } as unknown as import('@nestjs/config').ConfigService,
    {} as unknown as import('src/integrations/redis/redis-lock.service').RedisLockService,
    {} as unknown as import('src/integrations/mail/mail.service').MailService,
  );

  return { service, calls, created, promoted };
}

describe('AuthService.onApplicationBootstrap (admin seed)', () => {
  it('is a no-op when the ADMIN_* group is unset', async () => {
    const { service, calls, created, promoted } = bootstrapHarness({});

    await service.onApplicationBootstrap();

    expect(calls).toEqual([]);
    expect(created).toHaveLength(0);
    expect(promoted).toHaveLength(0);
  });

  it('is a no-op when the group is only partially configured', async () => {
    const { service, calls } = bootstrapHarness({
      ADMIN_EMAIL: ADMIN_ENV.ADMIN_EMAIL,
    });

    await service.onApplicationBootstrap();

    expect(calls).toEqual([]);
  });

  it('creates a verified ADMIN account whose hash matches ADMIN_PASSWORD', async () => {
    const { service, calls, created } = bootstrapHarness(ADMIN_ENV);

    await service.onApplicationBootstrap();

    expect(calls).toEqual(['createUser']);
    expect(created).toHaveLength(1);
    expect(created[0].email).toBe(ADMIN_ENV.ADMIN_EMAIL);
    expect(created[0].fullname).toBe(ADMIN_ENV.ADMIN_FULLNAME);
    expect(created[0].role).toBe('ADMIN');
    expect(created[0].emailVerifiedAt).toBeInstanceOf(Date);
    // bcrypt hash, never the plaintext
    expect(created[0].passwordHash).not.toBe(ADMIN_ENV.ADMIN_PASSWORD);
    await expect(
      bcrypt.compare(
        ADMIN_ENV.ADMIN_PASSWORD,
        created[0].passwordHash as string,
      ),
    ).resolves.toBe(true);
  });

  it('promotes an existing account to ADMIN and re-stamps credentials', async () => {
    const { service, calls, created, promoted } = bootstrapHarness(ADMIN_ENV, {
      existing: userRow({ id: 'u-9', role: 'USER' }),
    });

    await service.onApplicationBootstrap();

    expect(calls).toEqual(['promoteUserToAdmin']);
    expect(created).toHaveLength(0);
    expect(promoted).toHaveLength(1);
    expect(promoted[0].userId).toBe('u-9');
    expect(promoted[0].data.emailVerifiedAt).toBeInstanceOf(Date);
    await expect(
      bcrypt.compare(
        ADMIN_ENV.ADMIN_PASSWORD,
        promoted[0].data.passwordHash as string,
      ),
    ).resolves.toBe(true);
  });

  it('is idempotent: a second boot re-promotes the same account', async () => {
    const { service, promoted } = bootstrapHarness(ADMIN_ENV, {
      existing: userRow({ id: 'u-9', role: 'ADMIN' }),
    });

    await service.onApplicationBootstrap();
    await service.onApplicationBootstrap();

    // Always ADMIN — never demoted, never duplicated.
    expect(promoted).toHaveLength(2);
    expect(promoted.every((p) => p.userId === 'u-9')).toBe(true);
  });

  it('skips the create when ADMIN_EMAIL is free but admins already exist', async () => {
    // An admin who changed their email must not resurrect a fresh ADMIN
    // (with the env password) at the abandoned address on the next boot.
    const { service, calls, created } = bootstrapHarness(ADMIN_ENV, {
      adminCount: 2,
    });

    await service.onApplicationBootstrap();

    expect(calls).toEqual([]);
    expect(created).toHaveLength(0);
  });

  it('does not rewrite the password when the env password already matches', async () => {
    const matchingHash = await bcrypt.hash(ADMIN_ENV.ADMIN_PASSWORD, 10);
    const { service, promoted } = bootstrapHarness(ADMIN_ENV, {
      existing: userRow({
        id: 'u-9',
        role: 'ADMIN',
        passwordHash: matchingHash,
      }),
    });

    await service.onApplicationBootstrap();

    expect(promoted).toHaveLength(1);
    expect(promoted[0].data.passwordHash).toBeUndefined();
    // emailVerifiedAt keeps its original stamp instead of being re-dated.
    expect(promoted[0].data.emailVerifiedAt).toEqual(
      new Date('2026-01-01T00:00:00.000Z'),
    );
  });

  it('logs and continues when the DB lookup fails', async () => {
    const { service, created, promoted } = bootstrapHarness(ADMIN_ENV, {
      failLookup: true,
    });

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(created).toHaveLength(0);
    expect(promoted).toHaveLength(0);
  });
});

// ─── Change password / change email ─────────────────────────────

const CURRENT_PASSWORD = 'Current@123';
const NEW_PASSWORD = 'NewPass@456';

async function credentialHarness(
  options: Parameters<typeof mailHarness>[0] = {},
) {
  const passwordHash = await bcrypt.hash(CURRENT_PASSWORD, 10);
  return mailHarness({
    user: userRow({ passwordHash }),
    userByEmail: null,
    ...options,
  });
}

describe('AuthService.changePassword', () => {
  it('rejects a wrong current password with 401 and writes nothing', async () => {
    const { service, passwordUpdates, sessionRevocations } =
      await credentialHarness();

    const error = await catchError(
      service.changePassword('u-1', {
        currentPassword: 'Wrong@123',
        newPassword: NEW_PASSWORD,
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect((error as AppException).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(passwordUpdates()).toBe(0);
    expect(sessionRevocations()).toBe(0);
  });

  it('writes the new hash and revokes every session in one transaction', async () => {
    const { service, calls, passwordHashWrites, sessionRevocations } =
      await credentialHarness();

    const result = await service.changePassword('u-1', {
      currentPassword: CURRENT_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(result).toEqual({ message: 'Password updated successfully' });
    expect(calls).toEqual([
      'updateUserPasswordHash',
      'revokeAllActiveTokensForUser',
    ]);
    expect(sessionRevocations()).toBe(1);
    await expect(
      bcrypt.compare(NEW_PASSWORD, passwordHashWrites[0]),
    ).resolves.toBe(true);
  });

  it('answers 404 for an unknown user', async () => {
    const { service } = await credentialHarness({ user: null });

    await expect(
      service.changePassword('ghost', {
        currentPassword: CURRENT_PASSWORD,
        newPassword: NEW_PASSWORD,
      }),
    ).rejects.toThrow('User not found');
  });

  it('refuses a banned account even with the right password', async () => {
    const { service, passwordUpdates, sessionRevocations } =
      await credentialHarness({ user: userRow({ status: 'banned' }) });

    const error = await catchError(
      service.changePassword('u-1', {
        currentPassword: CURRENT_PASSWORD,
        newPassword: NEW_PASSWORD,
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect(passwordUpdates()).toBe(0);
    expect(sessionRevocations()).toBe(0);
  });
});

describe('AuthService.requestEmailChange', () => {
  const NEW_EMAIL = 'newbox@prime.dev';

  it('rejects a wrong password with 401 and mints nothing', async () => {
    const { service, calls, sentMails } = await credentialHarness();

    const error = await catchError(
      service.requestEmailChange('u-1', {
        newEmail: NEW_EMAIL,
        password: 'Wrong@123',
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect(calls).toEqual([]);
    expect(sentMails).toHaveLength(0);
  });

  it('rejects the current address as the new one', async () => {
    const { service } = await credentialHarness();

    const error = await catchError(
      service.requestEmailChange('u-1', {
        newEmail: 'user@prime.dev',
        password: CURRENT_PASSWORD,
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });

  it('answers 409 EMAIL_EXISTS when the new address is taken', async () => {
    const { service } = await credentialHarness({
      userByEmail: userRow({ id: 'u-2', email: NEW_EMAIL }),
    });

    const error = await catchError(
      service.requestEmailChange('u-1', {
        newEmail: NEW_EMAIL,
        password: CURRENT_PASSWORD,
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_EXISTS);
    expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('rotates tokens, stores the target on VERIFY_NEW_EMAIL and mails the NEW address', async () => {
    const { service, calls, createdTokens, sentMails } =
      await credentialHarness();

    const result = await service.requestEmailChange('u-1', {
      newEmail: NEW_EMAIL,
      password: CURRENT_PASSWORD,
    });

    expect(result.message).toContain('new email address');
    expect(calls).toEqual(['rotateEmailTokensForUser', 'createEmailToken']);
    expect(createdTokens).toHaveLength(1);
    expect(createdTokens[0].purpose).toBe(EmailTokenPurpose.VERIFY_NEW_EMAIL);
    expect(createdTokens[0].newEmail).toBe(NEW_EMAIL);
    const raw = tokenFromMailText(sentMails[0].text);
    expect(createdTokens[0].tokenHash).toBe(sha256Hex(raw));
    // Proof goes to the mailbox being claimed, not the old one.
    expect(sentMails[0].to).toBe(NEW_EMAIL);
  });

  it('still answers 200 when the mail send fails (token already committed)', async () => {
    const { service, createdTokens } = await credentialHarness({
      mailResult: { success: false, error: 'provider down' },
    });

    const result = await service.requestEmailChange('u-1', {
      newEmail: NEW_EMAIL,
      password: CURRENT_PASSWORD,
    });

    expect(result.message).toContain('new email address');
    expect(createdTokens).toHaveLength(1);
  });

  it('refuses a banned account before minting a token', async () => {
    const { service, calls, sentMails } = await credentialHarness({
      user: userRow({ status: 'banned' }),
    });

    const error = await catchError(
      service.requestEmailChange('u-1', {
        newEmail: NEW_EMAIL,
        password: CURRENT_PASSWORD,
      }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect(calls).toEqual([]);
    expect(sentMails).toHaveLength(0);
  });
});

describe('AuthService.verifyEmail — VERIFY_NEW_EMAIL', () => {
  const NEW_EMAIL = 'newbox@prime.dev';

  function newEmailToken(overrides: Partial<EmailTokenRow> = {}) {
    return emailTokenRow({
      tokenHash: RAW_TOKEN_HASH,
      purpose: EmailTokenPurpose.VERIFY_NEW_EMAIL,
      newEmail: NEW_EMAIL,
      ...overrides,
    });
  }

  it('rewrites user.email, stamps verified and revokes sessions in one transaction', async () => {
    const { service, calls, emailWrites, emailUpdates, sessionRevocations } =
      mailHarness({ emailToken: newEmailToken() });

    const result = await service.verifyEmail({ token: RAW_TOKEN });

    expect(result).toEqual({ message: 'Email updated successfully' });
    expect(calls).toEqual([
      'consumeEmailToken',
      'updateUserEmailAndVerify',
      'revokeAllActiveTokensForUser',
    ]);
    expect(emailUpdates()).toBe(1);
    expect(emailWrites[0]).toEqual({ userId: 'u-1', email: NEW_EMAIL });
    expect(sessionRevocations()).toBe(1);
  });

  it('answers 400 and touches nothing when the consume loses the race', async () => {
    const { service, emailUpdates, sessionRevocations } = mailHarness({
      emailToken: newEmailToken(),
      consumeCount: 0,
    });

    const error = await catchError(service.verifyEmail({ token: RAW_TOKEN }));

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_TOKEN_INVALID);
    expect(emailUpdates()).toBe(0);
    expect(sessionRevocations()).toBe(0);
  });

  it('answers 400 for a VERIFY_NEW_EMAIL token missing its target address', async () => {
    const { service, calls } = mailHarness({
      emailToken: newEmailToken({ newEmail: null }),
    });

    const error = await catchError(service.verifyEmail({ token: RAW_TOKEN }));

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_TOKEN_INVALID);
    expect(calls).toEqual([]);
  });
});

// ─── Google Sign-In ─────────────────────────────────────────────

const mockVerifyGoogle = jest.mocked(verifyGoogleIdToken);

const GOOGLE_IDENTITY = {
  sub: 'google-sub-1',
  email: 'user@prime.dev',
  emailVerified: true,
  name: 'Google User',
};

function googleHarness(
  options: Parameters<typeof mailHarness>[0],
  identity: Partial<typeof GOOGLE_IDENTITY> | Error = GOOGLE_IDENTITY,
) {
  if (identity instanceof Error) {
    mockVerifyGoogle.mockRejectedValue(identity);
  } else {
    mockVerifyGoogle.mockResolvedValue({ ...GOOGLE_IDENTITY, ...identity });
  }
  return mailHarness(options);
}

describe('AuthService.loginWithGoogle', () => {
  beforeEach(() => mockVerifyGoogle.mockReset());

  it('creates a verified USER account for a brand-new Google identity', async () => {
    const { service, createdUsers } = googleHarness({ userByEmail: null });

    const result = await service.loginWithGoogle({ credential: 'jwt' });

    expect(result.accessToken).toBe('access-token');
    expect(result.user.email).toBe('user@prime.dev');
    expect(result.user.emailVerified).toBe(true);
    expect(createdUsers).toHaveLength(1);
    const created = createdUsers[0];
    expect(created.googleSub).toBe('google-sub-1');
    expect(created.role).toBe('USER');
    expect(created.emailVerifiedAt).toBeInstanceOf(Date);
    // Unusable random secret — never the Google credential itself.
    expect(typeof created.passwordHash).toBe('string');
    expect(created.passwordHash).not.toBe('jwt');
  });

  it('links google_sub onto an existing verified password account', async () => {
    const { service, googleLinks, createdUsers, calls } = googleHarness({
      userByEmail: userRow({ googleSub: null }),
    });

    const result = await service.loginWithGoogle({ credential: 'jwt' });

    expect(result.user.id).toBe('u-1');
    expect(googleLinks).toEqual([{ userId: 'u-1', googleSub: 'google-sub-1' }]);
    expect(createdUsers).toHaveLength(0);
    expect(calls).toContain('linkGoogleSub');
  });

  it('logs in an already-linked account without touching email lookup writes', async () => {
    const { service, googleLinks, createdUsers } = googleHarness({
      userByGoogleSub: userRow({ googleSub: 'google-sub-1' }),
      userByEmail: null,
    });

    const result = await service.loginWithGoogle({ credential: 'jwt' });

    expect(result.user.id).toBe('u-1');
    expect(googleLinks).toHaveLength(0);
    expect(createdUsers).toHaveLength(0);
  });

  it('rejects an unverified Google email with 401', async () => {
    const { service, createdUsers, googleLinks } = googleHarness(
      { userByEmail: null },
      { emailVerified: false },
    );

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect((error as AppException).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(createdUsers).toHaveLength(0);
    expect(googleLinks).toHaveLength(0);
  });

  it('rejects a bad signature / expired token with 401', async () => {
    const { service } = googleHarness(
      { userByEmail: null },
      new Error('signature verification failed'),
    );

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect((error as AppException).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('refuses a banned account with 403 ACCOUNT_BANNED', async () => {
    const { service } = googleHarness({
      userByGoogleSub: userRow({ status: 'banned' }),
    });

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    expect((error as AppException).getStatus()).toBe(HttpStatus.FORBIDDEN);
  });

  it('answers 409 when the email is already linked to a different Google sub', async () => {
    const { service, googleLinks } = googleHarness({
      userByEmail: userRow({ googleSub: 'other-google-sub' }),
    });

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.CONFLICT);
    expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
    expect(googleLinks).toHaveLength(0);
  });

  it('refuses to link onto an unverified password account (403 EMAIL_NOT_VERIFIED)', async () => {
    const { service, googleLinks } = googleHarness({
      userByEmail: userRow({ emailVerifiedAt: null }),
    });

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect(googleLinks).toHaveLength(0);
  });

  it('answers 401 when GOOGLE_CLIENT_ID is not configured', async () => {
    const { service } = googleHarness(
      { userByEmail: null, noGoogleConfig: true },
      GOOGLE_IDENTITY,
    );

    const error = await catchError(
      service.loginWithGoogle({ credential: 'jwt' }),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect(mockVerifyGoogle).not.toHaveBeenCalled();
  });
});
