import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import type { UserStatus } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { AdminUserSortField } from './types/admin-user-sort.type';
import type { SortOrder } from 'src/common/types/sort-order.type';

/** Advisory-lock key for role changes — see `lockRoleChanges`. */
const ROLE_CHANGE_LOCK_KEY = 841_217_001;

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
    sort?: AdminUserSortField;
    dir?: SortOrder;
  }) {
    return this.prisma.user.findMany({
      where: this.adminUserWhere(params),
      select: ADMIN_USER_SELECT,
      skip: params.skip,
      take: params.take,
      orderBy: this.buildAdminUserOrderBy(params.sort, params.dir),
    });
  }

  /** Whitelisted header sort; `createdAt`+`id` tiebreak keeps pages stable. */
  private buildAdminUserOrderBy(
    sort: AdminUserSortField | undefined,
    dir: SortOrder = 'desc',
  ): Prisma.UserOrderByWithRelationInput[] {
    // No `sort` means the historical default — `dir` alone must not flip it.
    const primary: Prisma.UserOrderByWithRelationInput =
      sort === undefined
        ? { createdAt: 'desc' }
        : sort === 'fullname'
          ? { fullname: dir }
          : sort === 'email'
            ? { email: dir }
            : sort === 'role'
              ? { role: dir }
              : sort === 'status'
                ? { status: dir }
                : { createdAt: dir };

    const tiebreak: Prisma.UserOrderByWithRelationInput[] =
      'createdAt' in primary
        ? [{ id: 'desc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }];
    return [primary, ...tiebreak];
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

  /**
   * Serialise every role change on one transaction-scoped advisory lock.
   *
   * The "keep at least one active admin" rule is a read-then-write: two
   * concurrent demotions under READ COMMITTED both count the same two admins
   * and both commit, leaving zero. One shared lock key is enough because role
   * changes are rare, and it disappears with the commit/rollback.
   */
  lockRoleChanges(client: DatabaseClient) {
    // The function returns `void` (OID 2278), which `$queryRaw` cannot
    // deserialize (P2010), so run it as a statement and drop the row count.
    return client.$executeRaw`SELECT pg_advisory_xact_lock(${ROLE_CHANGE_LOCK_KEY}::bigint)`;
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
