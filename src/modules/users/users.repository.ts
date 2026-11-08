import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import type { UserStatus } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';

const ADMIN_USER_SELECT = {
  id: true,
  fullname: true,
  email: true,
  phone: true,
  avatarUrl: true,
  role: true,
  status: true,
  createdAt: true,
  _count: { select: { bookings: true } },
} as const satisfies Prisma.UserSelect;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  withTransaction<T>(fn: (client: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(fn);
  }

  getById(id: string, client: DatabaseClient = this.prisma) {
    return client.user.findUnique({ where: { id } });
  }

  /** Exact-email lookup for transfer recipients — only the display fields. */
  getRecipientByEmail(email: string, client: DatabaseClient = this.prisma) {
    return client.user.findUnique({
      where: { email },
      select: { id: true, fullname: true, email: true, avatarUrl: true },
    });
  }

  update(
    id: string,
    data: Prisma.UserUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.update({ where: { id }, data });
  }

  // ─── Admin management ─────────────────────────────────────────

  private adminUserWhere(params: {
    search?: string;
    role?: 'USER' | 'ADMIN';
    status?: UserStatus;
  }): Prisma.UserWhereInput {
    return {
      ...(params.role ? { role: params.role } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { email: { contains: params.search, mode: 'insensitive' } },
              { fullname: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  getAdminUsers(params: {
    search?: string;
    role?: 'USER' | 'ADMIN';
    status?: UserStatus;
    skip: number;
    take: number;
  }) {
    return this.prisma.user.findMany({
      where: this.adminUserWhere(params),
      select: ADMIN_USER_SELECT,
      skip: params.skip,
      take: params.take,
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  countAdminUsers(params: {
    search?: string;
    role?: 'USER' | 'ADMIN';
    status?: UserStatus;
  }) {
    return this.prisma.user.count({ where: this.adminUserWhere(params) });
  }

  getAdminUserById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: ADMIN_USER_SELECT,
    });
  }

  /**
   * "Who else still has ADMIN" — a demote that would leave zero admins is
   * refused, so the workspace always keeps a working admin.
   */
  countActiveAdmins(client: DatabaseClient = this.prisma) {
    return client.user.count({ where: { role: 'ADMIN', status: 'active' } });
  }

  /** Conditional demote helper is NOT read-then-write — the service guards via countActiveAdmins inside one transaction. */

  /** Ban kills every live session of the account (hash = the stored token). */
  revokeRefreshTokensByUserId(
    userId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true },
    });
  }
}
