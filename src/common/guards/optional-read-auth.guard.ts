import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { sha256Hex } from 'src/common/utils/token-hash';

/**
 * Optional identity: same credential resolution as ReadAuthGuard (Bearer JWT
 * or refreshToken cookie) but NEVER rejects — unauthenticated callers just
 * proceed with `req.user` undefined.
 *
 * Used by `GET /seats` so a caller's own unexpired seat holds can be excluded
 * from `occupied` (hard-refresh restore) while the endpoint stays public.
 * Strategy failures are swallowed on purpose.
 */
interface RequestWithAuth {
  headers: Record<string, unknown>;
  cookies?: Record<string, string | undefined>;
  user?: {
    id: string;
    role: string;
    fullname: string;
    email: string;
  };
}

@Injectable()
export class OptionalReadAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();

    if (this.hasBearerToken(request)) {
      try {
        return (await super.canActivate(context)) as boolean;
      } catch {
        return true; // bad/absent Bearer → anonymous
      }
    }

    const user = await this.userFromRefreshCookie(
      request.cookies?.refreshToken,
    );
    if (user) request.user = user;

    return true;
  }

  private hasBearerToken(request: {
    headers: Record<string, unknown>;
  }): boolean {
    const authorization = request.headers.authorization;
    return (
      typeof authorization === 'string' && authorization.startsWith('Bearer ')
    );
  }

  private async userFromRefreshCookie(token?: string) {
    if (!token) return null;

    const refreshToken = await this.prisma.refreshToken.findUnique({
      // DB stores hashes only (see AuthService)
      where: { token: sha256Hex(token) },
      include: { user: true },
    });

    if (
      !refreshToken ||
      refreshToken.revoked ||
      refreshToken.expiresAt <= new Date()
    ) {
      return null;
    }

    return {
      id: refreshToken.user.id,
      role: refreshToken.user.role,
      fullname: refreshToken.user.fullname,
      email: refreshToken.user.email,
    };
  }
}
