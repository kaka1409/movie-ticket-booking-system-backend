import type { ExecutionContext } from '@nestjs/common';
import { sha256Hex } from 'src/common/utils/token-hash';
import { OptionalReadAuthGuard } from './optional-read-auth.guard';

// The passport mixin pulls in a strategy registry we do not need: the guard's
// own decision is what these tests pin down, so `super.canActivate` becomes a
// controllable stub.
let bearerVerdict: () => Promise<boolean> = () => Promise.resolve(true);

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () =>
    class {
      canActivate(): Promise<boolean> {
        return bearerVerdict();
      }
    },
}));

interface FakeRequest {
  headers: Record<string, unknown>;
  cookies?: Record<string, string | undefined>;
  user?: { id: string; role: string; fullname: string; email: string };
}

function contextFor(request: FakeRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function harness(cookieRow: Record<string, unknown> | null) {
  let lookups = 0;
  const prisma = {
    refreshToken: {
      findUnique: (): Promise<Record<string, unknown> | null> => {
        lookups += 1;
        return Promise.resolve(cookieRow);
      },
    },
  };
  const guard = new OptionalReadAuthGuard(
    prisma as unknown as import('src/database/prisma/prisma.service').PrismaService,
  );
  return { guard, lookups: () => lookups };
}

const validCookieRow = {
  token: sha256Hex('cookie-token'),
  revoked: false,
  expiresAt: new Date(Date.now() + 60_000),
  user: {
    id: 'u-1',
    role: 'USER',
    fullname: 'Test User',
    email: 'user@prime.dev',
  },
};

describe('OptionalReadAuthGuard', () => {
  afterEach(() => {
    bearerVerdict = () => Promise.resolve(true);
  });

  it('falls back to the refresh cookie when the Bearer token is rejected', async () => {
    // A tab left open overnight: the RAM access token expired, the cookie did not.
    bearerVerdict = () => Promise.reject(new Error('jwt expired'));
    const { guard } = harness(validCookieRow);
    const request: FakeRequest = {
      headers: { authorization: 'Bearer stale.jwt' },
      cookies: { refreshToken: 'cookie-token' },
    };

    const allowed = await guard.canActivate(contextFor(request));

    expect(allowed).toBe(true);
    expect(request.user).toEqual({
      id: 'u-1',
      role: 'USER',
      fullname: 'Test User',
      email: 'user@prime.dev',
    });
  });

  it('uses the Bearer token alone when it is valid (no cookie read)', async () => {
    const { guard, lookups } = harness(validCookieRow);
    const request: FakeRequest = {
      headers: { authorization: 'Bearer good.jwt' },
      cookies: { refreshToken: 'cookie-token' },
    };

    const allowed = await guard.canActivate(contextFor(request));

    expect(allowed).toBe(true);
    expect(lookups()).toBe(0);
  });

  it('stays anonymous when a rejected Bearer has no cookie behind it', async () => {
    bearerVerdict = () => Promise.reject(new Error('invalid signature'));
    const { guard } = harness(validCookieRow);
    const request: FakeRequest = {
      headers: { authorization: 'Bearer bad.jwt' },
    };

    const allowed = await guard.canActivate(contextFor(request));

    expect(allowed).toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('stays anonymous for a revoked or expired cookie', async () => {
    for (const row of [
      { ...validCookieRow, revoked: true },
      { ...validCookieRow, expiresAt: new Date(Date.now() - 1) },
      null,
    ]) {
      const { guard } = harness(row);
      const request: FakeRequest = {
        headers: {},
        cookies: { refreshToken: 'cookie-token' },
      };

      const allowed = await guard.canActivate(contextFor(request));

      expect(allowed).toBe(true);
      expect(request.user).toBeUndefined();
    }
  });

  it('ignores a non-Bearer Authorization header', async () => {
    const { guard, lookups } = harness(validCookieRow);
    const request: FakeRequest = {
      headers: { authorization: 'Basic dXNlcjpwYXNz' },
      cookies: { refreshToken: 'cookie-token' },
    };

    await guard.canActivate(contextFor(request));

    // No JWT attempt, so the cookie is the only source consulted.
    expect(lookups()).toBe(1);
    expect(request.user?.id).toBe('u-1');
  });
});
