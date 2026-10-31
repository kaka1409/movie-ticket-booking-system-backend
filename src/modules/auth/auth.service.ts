import {
  Injectable,
  Logger,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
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

  async rotateRefreshToken(refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Invalid refresh token');

    // DB holds SHA-256 hashes only; hash the presented cookie first
    const hashedToken = sha256Hex(refreshToken);
    const token = await this.authRepository.getRefreshToken(hashedToken);

    if (!token) throw new UnauthorizedException('Invalid refresh token');

    if (token.revoked) {
      // Reuse detection: a revoked token presented again means the token
      // family is compromised — revoke every live token of that user so both
      // the attacker and the legitimate client must re-authenticate.
      await this.authRepository.revokeAllActiveTokensForUser(token.userId);
      // Loud on purpose: someone presented an already-revoked token, so every
      // live session of this user was just killed. Without this line the only
      // witness is the 401 handed back to whoever asked.
      this.logger.error(
        `refresh token reuse detected: user=${token.userId} — every live session of that user was revoked`,
      );
      throw new UnauthorizedException(
        'Refresh token reuse detected — all sessions revoked',
      );
    }
    if (token.expiresAt < new Date())
      throw new UnauthorizedException('Refresh token expired');

    const newRefreshToken = this.generateRefreshToken();
    await this.authRepository.withTransaction(async (tx) => {
      await this.authRepository.markTokenRevoked(hashedToken, tx);
      await this.authRepository.createRefreshToken(
        {
          token: sha256Hex(newRefreshToken),
          userId: token.userId,
          expiresAt: this.computeRefreshTokenExpiry(),
        },
        tx,
      );
    });

    const user = await this.authRepository.getUserById(token.userId);

    if (!user) throw new UnauthorizedException('User not found');

    if (user.status === 'banned') {
      // Banned accounts cannot mint new sessions; existing tokens were
      // already revoked when the ban was applied.
      this.logger.warn(`refresh refused: user=${user.id} reason=banned`);
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const accessToken = this.jwtService.sign({
      sub: user.id,
      role: user.role,
    });

    this.logger.log(`refresh rotation: user=${token.userId}`);
    return {
      accessToken: accessToken,
      refreshToken: newRefreshToken,
      user: UserResponseSchema.parse(user),
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupExpiredRefreshTokens() {
    const { count } = await this.authRepository.deleteExpiredRefreshTokens(
      new Date(),
    );

    this.logger.log(`cleanup: ${count} expired refresh tokens`);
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
