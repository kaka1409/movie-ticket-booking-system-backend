import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { ReadAuthGuard } from './read-auth.guard';

/**
 * Cookie-or-Bearer auth restricted to administrators.
 *
 * Admin screens read their data in Server Components, which only have the
 * refresh cookie (no RAM access token), so admin GETs need the same cookie
 * fallback as `/user/search`. Writes stay JWT-only (Bearer from the console's
 * RAM token) — only reads carry this guard.
 *
 * Applied together with `@Public()` (bypasses the global JWT guard) so the
 * cookie path can run at all.
 */
@Injectable()
export class AdminReadAuthGuard extends ReadAuthGuard {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async canActivate(
    context: Parameters<ReadAuthGuard['canActivate']>[0],
  ): Promise<boolean> {
    const ok = await super.canActivate(context);
    if (!ok) return false;

    const request = context
      .switchToHttp()
      .getRequest<{ user?: { role?: string } }>();
    if (request.user?.role !== 'ADMIN') {
      throw new ForbiddenException('Administrator role required');
    }
    return true;
  }
}
