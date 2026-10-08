import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { sha256Hex } from 'src/common/utils/token-hash';

/**
 * Read auth: accepts EITHER an `Authorization: Bearer <accessToken>` header
 * (normal passport-jwt path) OR the httpOnly `refreshToken` cookie.
 *
 * The cookie path exists because the frontend keeps the access token in RAM
 * only — its server components (status pages) can forward cookies but never a
 * Bearer token. The refresh token is a random 64-hex string stored in DB, so
 * validation is a DB lookup (`revoked = false`, `expiresAt > now`), not a JWT
 * signature check. `req.user` gets the same shape JwtStrategy.validate returns.
 *
 * Used by: `GET /bookings/:id`.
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
      // Invalid/expired Bearer token → super throws UnauthorizedException
      return (await super.canActivate(context)) as boolean;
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
