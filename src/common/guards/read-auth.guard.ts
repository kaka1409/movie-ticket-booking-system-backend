import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { sha256Hex } from 'src/common/utils/token-hash';

/**
 * Bearer OR refresh-cookie (FE server components forward cookies only,
 * token in RAM). Cookie = 64-hex DB lookup (revoked/expiry), not JWT.
 * Used by: `GET /bookings/:id` (+tickets).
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
export class ReadAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();

    if (this.hasBearerToken(request)) {
      try {
        if ((await super.canActivate(context)) as boolean) return true;
      } catch {
        // Stale RAM access token + valid refresh cookie is a normal state for a
        // long-lived tab, so the cookie stays a fallback rather than a 401.
      }
    }

    const user = await this.userFromRefreshCookie(
      request.cookies?.refreshToken,
    );
    if (user) {
      request.user = user;
      return true;
    }

    throw new UnauthorizedException('Authentication required');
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
