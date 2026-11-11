import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { sha256Hex } from 'src/common/utils/token-hash';

/**
 * Same credential resolution as ReadAuthGuard but never rejects — failures
 * swallowed, anon proceeds with `req.user` undefined. For `GET /seats`
 * own-hold exclusion.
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
        if ((await super.canActivate(context)) as boolean) return true;
      } catch {
        // A stale RAM access token must not hide a valid refresh cookie: the
        // two credentials are alternatives, so fall through and try the other.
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
