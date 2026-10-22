import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  findUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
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

  findRefreshToken(token: string) {
    return this.prisma.refreshToken.findUnique({ where: { token } });
  }

  /** Logout: revoke by hash, returns the affected count. */
  revokeRefreshTokenByHash(token: string) {
    return this.prisma.refreshToken.updateMany({
      where: { token },
      data: { revoked: true },
    });
  }

  /** Reuse detection: kill every still-live token of a user. */
  revokeAllActiveTokensForUser(
    userId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true },
    });
  }

  markTokenRevoked(token: string, client: DatabaseClient = this.prisma) {
    return client.refreshToken.update({
      where: { token },
      data: { revoked: true },
    });
  }

  deleteExpiredRefreshTokens(now: Date) {
    return this.prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });
  }
}
