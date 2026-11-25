import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MEDIA_STORAGE } from 'src/integrations/media/constants';
import type { MediaStorage } from 'src/integrations/media/interfaces/media-storage.interface';
import { UsersRepository } from './users.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseSchema } from './schemas/user.response.schema';
import { RecipientResponseSchema } from './schemas/recipient.response.schema';
import { AdminGetUsersDto } from './dto/admin-get-users.dto';
import { AdminUserResponseSchema } from './schemas/admin-user.response.schema';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type { UserRole, UserStatus } from 'src/generated/prisma/client';
import { buildAvatarPublicId } from './utils/avatar-public-id.util';
import { normalizeAvatar } from './utils/normalize-avatar.util';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    @Inject(MEDIA_STORAGE) private readonly mediaStorage: MediaStorage | null,
  ) {}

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
      ...(updateUserDto.dob !== undefined && {
        dob: new Date(updateUserDto.dob),
      }),
    });

    this.logger.log(`profile updated: user=${id} fields=${changedFields}`);
    return UserResponseSchema.parse(updatedUser);
  }

  // ─── Avatar ───────────────────────────────────────────────────

  /**
   * Upload → normalize → store → persist. The DB write is the commit point:
   * a failed write deletes the object it just created, while the previous
   * avatar is only deleted *after* the row points at the new one.
   */
  async uploadAvatar(userId: string, file: Express.Multer.File) {
    const storage = this.requireStorage();
    const user = await this.requireUser(userId);

    const normalized = await normalizeAvatar(file.buffer);
    if (!normalized) {
      throw new AppException({
        code: ERROR_CODES.UNSUPPORTED_IMAGE,
        message: 'Upload a JPEG, PNG, WebP, AVIF, GIF or TIFF image',
        status: HttpStatus.BAD_REQUEST,
      });
    }

    const publicId = buildAvatarPublicId(userId, normalized.buffer);

    let url: string;
    try {
      ({ url } = await storage.put({
        publicId,
        buffer: normalized.buffer,
        contentType: normalized.contentType,
      }));
    } catch (error) {
      this.logger.error(
        `avatar upload failed: user=${userId} ${String(error)}`,
      );
      throw new AppException({
        code: ERROR_CODES.MEDIA_UPLOAD_FAILED,
        message: 'Could not store the image, please try again',
        status: HttpStatus.BAD_GATEWAY,
      });
    }

    let updatedUser;
    try {
      updatedUser = await this.usersRepository.update(userId, {
        avatarUrl: url,
        avatarPublicId: publicId,
      });
    } catch (error) {
      // The DB rejected the write, so the object we just stored is unreachable
      // — unless the content is unchanged, in which case `publicId` IS the live
      // avatar and deleting it would break the current image.
      if (publicId !== user.avatarPublicId) {
        await storage.delete(publicId).catch(() => undefined);
      }
      throw error;
    }

    const previousPublicId = user.avatarPublicId;
    if (previousPublicId && previousPublicId !== publicId) {
      void storage.delete(previousPublicId).catch(() => undefined);
    }

    this.logger.log(`avatar updated: user=${userId}`);
    return UserResponseSchema.parse(updatedUser);
  }

  /** Clears the row first, then drops the object: an orphan is harmless, a broken URL is not. */
  async removeAvatar(userId: string) {
    const user = await this.requireUser(userId);
    if (!user.avatarUrl && !user.avatarPublicId) {
      return UserResponseSchema.parse(user);
    }

    const updatedUser = await this.usersRepository.update(userId, {
      avatarUrl: null,
      avatarPublicId: null,
    });

    const publicId = user.avatarPublicId;
    if (publicId) {
      void this.mediaStorage?.delete(publicId).catch(() => undefined);
    }

    this.logger.log(`avatar removed: user=${userId}`);
    return UserResponseSchema.parse(updatedUser);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminUsers(query: AdminGetUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const params = {
      search: query.search,
      role: query.role,
      status: query.status,
    };

    const [users, total] = await Promise.all([
      this.usersRepository.getAdminUsers({
        ...params,
        skip: (page - 1) * limit,
        take: limit,
        sort: query.sort,
        dir: query.dir,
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
   * zero ACTIVE admins is refused inside one transaction.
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

    await this.usersRepository.withTransaction(async (client) => {
      // Must precede the count: without it two demotions read the same state.
      await this.usersRepository.lockRoleChanges(client);

      if (role === 'USER') {
        const activeAdmins =
          await this.usersRepository.countActiveAdmins(client);
        const target = await this.usersRepository.getById(userId, client);
        if (activeAdmins <= 1 && target?.role === 'ADMIN') {
          throw new AppException({
            code: ERROR_CODES.FORBIDDEN,
            message: 'Cannot demote the last active admin',
            status: HttpStatus.CONFLICT,
          });
        }
      }

      await this.usersRepository.update(userId, { role }, client);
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

    // Ban + session revocation must commit together: a revoked write outside
    // the transaction could leave a banned user holding live refresh tokens.
    const { revokedCount } = await this.usersRepository.withTransaction(
      async (client) => {
        await this.usersRepository.update(userId, { status }, client);
        if (status !== 'banned') return { revokedCount: 0 };
        const { count } =
          await this.usersRepository.revokeRefreshTokensByUserId(
            userId,
            client,
          );
        return { revokedCount: count };
      },
    );

    if (status === 'banned') {
      this.logger.warn(
        `user banned: admin=${requesterId} user=${userId} sessionsRevoked=${revokedCount}`,
      );
    } else {
      this.logger.log(`user unbanned: admin=${requesterId} user=${userId}`);
    }

    return this.getAdminUserById(userId);
  }

  // ─── helpers ─────────────────────────────────────────────────

  /**
   * `MEDIA_STORAGE=disabled` keeps a clone bootable, so the refusal belongs at
   * request time (503), not at boot.
   */
  private requireStorage(): MediaStorage {
    if (!this.mediaStorage) {
      throw new AppException({
        code: ERROR_CODES.MEDIA_NOT_CONFIGURED,
        message: 'Avatar storage is not configured',
        status: HttpStatus.SERVICE_UNAVAILABLE,
      });
    }
    return this.mediaStorage;
  }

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
  avatarUrl: string | null;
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
