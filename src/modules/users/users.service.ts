import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseSchema } from './schemas/user.response.schema';
import { RecipientResponseSchema } from './schemas/recipient.response.schema';
import { AdminGetUsersDto } from './dto/admin-get-users.dto';
import { AdminUserResponseSchema } from './schemas/admin-user.response.schema';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type { UserRole, UserStatus } from 'src/generated/prisma/client';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly usersRepository: UsersRepository) {}

  async getUserById(id: string) {
    const user = await this.usersRepository.getById(id);

    if (!user) throw new NotFoundException('User not found');
    return UserResponseSchema.parse(user);
  }

  /**
   * Exact-email transfer-recipient lookup. Owner-or-404: an unregistered email
   * and the requester's own email both answer 404 so the endpoint never leaks
   * account existence or enables self-transfer.
   */
  async getRecipientByEmail(email: string, requesterId: string) {
    const recipient = await this.usersRepository.getRecipientByEmail(email);

    if (!recipient || recipient.id === requesterId) {
      throw new NotFoundException('Recipient not found');
    }
    return RecipientResponseSchema.parse(recipient);
  }

  async updateUserById(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.usersRepository.getById(id);

    if (!user) throw new NotFoundException('User not found');

    const changedFields = (['fullname', 'phone', 'dob'] as const).filter(
      (field) => updateUserDto[field] !== undefined,
    ).length;

    const updatedUser = await this.usersRepository.update(id, {
      ...(updateUserDto.fullname !== undefined && {
        fullname: updateUserDto.fullname,
      }),
      ...(updateUserDto.phone !== undefined && {
        phone: updateUserDto.phone,
      }),
      ...(updateUserDto.dob !== undefined && { dob: updateUserDto.dob }),
    });

    this.logger.log(`profile updated: user=${id} fields=${changedFields}`);
    return UserResponseSchema.parse(updatedUser);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminUsers(query: AdminGetUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const params = { search: query.search, role: query.role };

    const [users, total] = await Promise.all([
      this.usersRepository.getAdminUsers({
        ...params,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.usersRepository.countAdminUsers(params),
    ]);

    return {
      users: users.map((row) => toAdminUser(row)),
      pagination: {
        total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
        hasNextPage: page < Math.ceil(total / limit),
      },
    };
  }

  async getAdminUserById(id: string) {
    const user = await this.usersRepository.getAdminUserById(id);
    if (!user) throw new NotFoundException('User not found');

    return toAdminUser(user);
  }

  /**
   * Role change. Two hard rules: nobody edits their own role (that is how a
   * workspace loses its admins by accident), and a demote that would leave
   * zero ACTIVE admins is refused inside one tx.
   */
  async updateUserRole(requesterId: string, userId: string, role: UserRole) {
    if (requesterId === userId) {
      throw new AppException({
        code: ERROR_CODES.SELF_ROLE_CHANGE,
        message: 'You cannot change your own role',
        status: HttpStatus.FORBIDDEN,
      });
    }

    await this.requireUser(userId);

    await this.usersRepository.withTransaction(async (tx) => {
      if (role === 'USER') {
        const activeAdmins = await this.usersRepository.countActiveAdmins(tx);
        const target = await this.usersRepository.getById(userId, tx);
        if (activeAdmins <= 1 && target?.role === 'ADMIN') {
          throw new AppException({
            code: ERROR_CODES.FORBIDDEN,
            message: 'Cannot demote the last active admin',
            status: HttpStatus.CONFLICT,
          });
        }
      }

      await this.usersRepository.update(userId, { role }, tx);
    });

    this.logger.log(
      `user role updated: admin=${requesterId} user=${userId} role=${role}`,
    );

    return this.getAdminUserById(userId);
  }

  /**
   * Ban/unban. Ban revokes every live refresh token (access tokens expire on
   * their own TTL) and login/refresh refuse the account from then on; the
   * row's booking history is untouched — a ban is not a delete.
   */
  async updateUserStatus(
    requesterId: string,
    userId: string,
    status: UserStatus,
  ) {
    await this.requireUser(userId);

    if (requesterId === userId && status === 'banned') {
      throw new AppException({
        code: ERROR_CODES.SELF_ROLE_CHANGE,
        message: 'You cannot ban your own account',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const updated = await this.usersRepository.update(userId, { status });

    if (status === 'banned') {
      const { count } =
        await this.usersRepository.revokeRefreshTokensByUserId(userId);
      this.logger.warn(
        `user banned: admin=${requesterId} user=${userId} sessionsRevoked=${count}`,
      );
    } else {
      this.logger.log(`user unbanned: admin=${requesterId} user=${userId}`);
    }

    void updated;
    return this.getAdminUserById(userId);
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireUser(id: string) {
    const user = await this.usersRepository.getById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}

/** `_count.bookings` → `bookingCount` for the admin user wire shape. */
function toAdminUser(row: {
  id: string;
  fullname: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: Date;
  _count?: { bookings: number };
}) {
  return AdminUserResponseSchema.parse({
    ...row,
    bookingCount: row._count?.bookings ?? 0,
  });
}
