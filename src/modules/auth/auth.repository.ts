import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  getUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  getUserById(id: string, client: DatabaseClient = this.prisma) {
    return client.user.findUnique({ where: { id } });
  }

  createUser(data: Prisma.UserCreateInput) {
    return this.prisma.user.create({ data });
  }

  createRefreshToken(
    data: { token: string; userId: string; expiresAt: Date },
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.create({ data });
  }

  getRefreshToken(token: string, client: DatabaseClient = this.prisma) {
    return client.refreshToken.findUnique({ where: { token } });
  }

  /** Logout: revoke by hash, returns the affected count. */
  revokeRefreshTokenByHash(token: string) {
    return this.prisma.refreshToken.updateMany({
      where: { token },
      data: { revoked: true, revokedAt: new Date() },
    });
  }

  /** Reuse detection: kill every still-live token of a user. */
  revokeAllActiveTokensForUser(
    userId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true, revokedAt: new Date() },
    });
  }

  /**
   * Serialise every rotation of one account on a transaction-scoped advisory
   * lock. Rotation is a read-then-write (read `revoked`, then revoke and mint),
   * so without it two parallel refreshes both pass the check and leave two live
   * tokens behind — which also defeats reuse detection in exactly the case it
   * exists for.
   */
  lockUserSessions(client: DatabaseClient, userId: string) {
    // The function returns `void` (OID 2278), which `$queryRaw` cannot
    // deserialize (P2010), so run it as a statement and drop the row count.
    return client.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
  }

  /**
   * Conditional revoke: only the caller that finds the row still live flips it.
   * `count === 0` means a parallel rotation already won.
   */
  revokeTokenIfActive(
    token: string,
    revokedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { token, revoked: false },
      data: { revoked: true, revokedAt },
    });
  }

  deleteExpiredRefreshTokens(now: Date) {
    return this.prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });
  }
}
