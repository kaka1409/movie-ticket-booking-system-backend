import {
  Injectable,
  Logger,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import type { CookieOptions } from 'express';
import { AuthRepository } from './auth.repository';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { parseDuration } from 'src/common/utils/duration';
import { sha256Hex } from 'src/common/utils/token-hash';
import { UserResponseSchema } from 'src/modules/users/schemas/user.response.schema';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import type { RotationOutcome } from './types/rotation-outcome.type';

/**
 * How long after a revoke a repeated presentation still counts as a parallel
 * request from the same client instead of a stolen token. Two tabs mounting at
 * once routinely race one refresh: the loser is treated as `raced` (401, family
 * intact). A replay outside this window is theft and revokes every session.
 */
export const REUSE_GRACE_MS = 10_000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  /**
   * Logging rule for this class: **never** log `refreshToken`, its
   * `sha256Hex` hash, `password`, or a JWT. Those are credentials; an id or an
   * email is enough to correlate a session.
   */
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisLock: RedisLockService,
  ) {}

  async register(dto: RegisterDto) {
    const existingEmail = await this.authRepository.getUserByEmail(dto.email);

    if (existingEmail)
      throw new AppException({
        code: ERROR_CODES.EMAIL_EXISTS,
        message: 'Email already exists',
        status: HttpStatus.CONFLICT,
      });

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const created = await this.authRepository.createUser({
      fullname: dto.fullname,
      email: dto.email,
      phone: dto.phone,
      passwordHash: passwordHash,
    });

    this.logger.log(`register success: user=${created.id} email=${dto.email}`);
    return { message: 'User registered successfully' };
  }

  async login(dto: LoginDto) {
    const user = await this.authRepository.getUserByEmail(dto.email);

    if (!user) {
      this.logger.warn(`login failed: email=${dto.email} reason=unknown_email`);
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    if (user.status === 'banned') {
      this.logger.warn(`login refused: user=${user.id} reason=banned`);
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isValid) {
      this.logger.warn(`login failed: email=${dto.email} reason=bad_password`);
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    const payload = {
      sub: user.id,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.generateRefreshToken();

    await this.authRepository.createRefreshToken({
      token: sha256Hex(refreshToken),
      userId: user.id,
      expiresAt: this.computeRefreshTokenExpiry(),
    });

    this.logger.log(`login success: user=${user.id} email=${user.email}`);
    return {
      accessToken,
      refreshToken,
      user: UserResponseSchema.parse(user),
    };
  }

  async logout(refreshToken: string) {
    let revoked = false;

    if (refreshToken) {
      const result = await this.authRepository.revokeRefreshTokenByHash(
        sha256Hex(refreshToken),
      );
      revoked = result.count > 0;
    }

    this.logger.log(`logout: revoked=${revoked}`);
    return { message: 'Logged out successfully' };
  }

  /**
   * Rotate the refresh cookie: the old token is revoked and a fresh one minted
   * in one transaction. Presenting an already-revoked token is treated as theft
   * — every live session of that user is revoked before the 401 goes out —
   * except inside {@link REUSE_GRACE_MS}, where a parallel request from the same
   * client (two tabs mounting at once) is the far likelier explanation.
   *
   * The revoke is conditional and runs under a per-user advisory lock: a plain
   * read-then-write let two simultaneous refreshes both succeed and leave two
   * live tokens behind.
   */
  async rotateRefreshToken(refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Invalid refresh token');

    // DB holds SHA-256 hashes only; hash the presented cookie first
    const hashedToken = sha256Hex(refreshToken);
    const token = await this.authRepository.getRefreshToken(hashedToken);

    if (!token) throw new UnauthorizedException('Invalid refresh token');

    const newRefreshToken = this.generateRefreshToken();
    const now = new Date();

    const rotation = await this.authRepository.withTransaction<RotationOutcome>(
      async (client) => {
        // Serialise rotations of one account: the grace check below can only be
        // evaluated once the competing request has finished writing.
        await this.authRepository.lockUserSessions(client, token.userId);

        const current = await this.authRepository.getRefreshToken(
          hashedToken,
          client,
        );
        if (!current) return { outcome: 'invalid' };

        if (current.revoked) {
          const withinGrace =
            current.revokedAt !== null &&
            now.getTime() - current.revokedAt.getTime() < REUSE_GRACE_MS;
          return withinGrace
            ? { outcome: 'raced', userId: current.userId }
            : { outcome: 'reused', userId: current.userId };
        }

        if (current.expiresAt <= now) return { outcome: 'expired' };

        // Read the owner before minting: a banned account must not receive a
        // live token that only gets rejected after it was persisted.
        const owner = await this.authRepository.getUserById(
          current.userId,
          client,
        );
        if (!owner) return { outcome: 'invalid' };
        if (owner.status === 'banned') {
          return { outcome: 'banned', userId: current.userId };
        }

        const revoked = await this.authRepository.revokeTokenIfActive(
          hashedToken,
          now,
          client,
        );
        // The advisory lock should make this unreachable; treat it like a race
        // rather than silently minting a second live token.
        if (revoked.count === 0) {
          return { outcome: 'raced', userId: current.userId };
        }

        await this.authRepository.createRefreshToken(
          {
            token: sha256Hex(newRefreshToken),
            userId: current.userId,
            expiresAt: this.computeRefreshTokenExpiry(),
          },
          client,
        );
        return { outcome: 'rotated', userId: current.userId, user: owner };
      },
    );

    switch (rotation.outcome) {
      case 'invalid':
        throw new UnauthorizedException('Invalid refresh token');
      case 'expired':
        throw new UnauthorizedException('Refresh token expired');
      case 'banned':
        // Banned accounts cannot mint new sessions; existing tokens were
        // already revoked when the ban was applied.
        this.logger.warn(
          `refresh refused: user=${rotation.userId} reason=banned`,
        );
        throw new AppException({
          code: ERROR_CODES.ACCOUNT_BANNED,
          message: 'This account is banned — contact support',
          status: HttpStatus.FORBIDDEN,
        });
      case 'raced':
        // A parallel request already rotated this token; the browser keeps the
        // cookie that request returned, so this caller only has to ask again.
        this.logger.warn(
          `refresh rotation raced: user=${rotation.userId} — the other request owns the new token`,
        );
        throw new UnauthorizedException('Refresh token already rotated');
      case 'reused':
        // Reuse detection: a revoked token presented again means the token
        // family is compromised — revoke every live token of that user so both
        // the attacker and the legitimate client must re-authenticate.
        await this.authRepository.revokeAllActiveTokensForUser(rotation.userId);
        // Loud on purpose: someone presented an already-revoked token, so every
        // live session of this user was just killed. Without this line the only
        // witness is the 401 handed back to whoever asked.
        this.logger.error(
          `refresh token reuse detected: user=${rotation.userId} — every live session of that user was revoked`,
        );
        throw new UnauthorizedException(
          'Refresh token reuse detected — all sessions revoked',
        );
    }

    const accessToken = this.jwtService.sign({
      sub: rotation.user.id,
      role: rotation.user.role,
    });

    this.logger.log(`refresh rotation: user=${rotation.userId}`);
    return {
      accessToken: accessToken,
      refreshToken: newRefreshToken,
      user: UserResponseSchema.parse(rotation.user),
    };
  }

  /** Nightly sweep of expired refresh-token rows; runs under the Redis lock so replicas don't duplicate the delete. */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupExpiredRefreshTokens() {
    await this.redisLock.withLock(
      'cron:auth:cleanup-expired-refresh-tokens',
      600_000, // 10 minutes TTL
      async () => {
        const { count } = await this.authRepository.deleteExpiredRefreshTokens(
          new Date(),
        );

        this.logger.log(`cleanup: ${count} expired refresh tokens`);
      },
    );
  }

  /**
   * Minimal account lookup for non-HTTP consumers (the notifications socket
   * gateway). A banned account answers `null`, same as a missing one — callers
   * only need "may this user hold a channel", not the reason.
   */
  async getActiveUserById(
    userId: string,
  ): Promise<{ id: string; status: string } | null> {
    const user = await this.authRepository.getUserById(userId);
    if (!user || user.status === 'banned') return null;
    return { id: user.id, status: user.status };
  }

  private generateRefreshToken(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
  }

  private computeRefreshTokenExpiry(): Date {
    const expiresIn = this.configService.get<string>(
      'REFRESH_TOKEN_EXPIRES_IN',
      '30d',
    );
    const ms = parseDuration(expiresIn);
    return new Date(Date.now() + ms);
  }

  /**
   * Cookie opts from env: maxAge = refresh TTL (not hardcoded); secure
   * unless disabled; sameSite default strict, none for cross-site
   * (Vercel→VPS) where Strict silently kills refresh.
   */
  buildRefreshTokenCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.getCookieSameSite(),
      path: '/',
      maxAge: parseDuration(
        this.configService.get<string>('REFRESH_TOKEN_EXPIRES_IN', '30d'),
      ),
    };
  }

  buildClearRefreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.getCookieSameSite(),
      path: '/',
    };
  }

  private getCookieSameSite(): 'strict' | 'lax' | 'none' {
    const raw = this.configService
      .get<string>('COOKIE_SAMESITE', 'strict')
      .toLowerCase();
    return raw === 'none' || raw === 'lax' ? raw : 'strict';
  }

  private isCookieSecure(): boolean {
    return this.configService.get<string>('COOKIE_SECURE', 'true') !== 'false';
  }
}
