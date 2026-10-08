import { Injectable, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { CookieOptions } from 'express';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { User } from 'src/generated/prisma/client';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { parseDuration } from 'src/common/utils/duration';
import { sha256Hex } from 'src/common/utils/token-hash';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    // Check if email already existed or not
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingEmail)
      throw new AppException({
        code: ERROR_CODES.EMAIL_EXISTS,
        message: 'Email already exists',
        status: HttpStatus.CONFLICT,
      });

    // Hashing password for security
    const passwordHash = await bcrypt.hash(dto.password, 10);

    await this.prisma.user.create({
      data: {
        fullname: dto.fullname,
        email: dto.email,
        passwordHash: passwordHash,
      },
    });

    return { message: 'User registered successfully' };
  }

  async login(dto: LoginDto) {
    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) throw new UnauthorizedException('Invalid email or password');

    // Password Hash comparison
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isValid) throw new UnauthorizedException('Invalid email or password');

    const payload = {
      sub: user.id,
      role: user.role,
    };

    // Generate access token and refresh token. Only the SHA-256 hash of the
    // refresh token is stored — a DB leak cannot be replayed as a session.
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.generateRefreshToken();

    // Save refresh token to database
    await this.prisma.refreshToken.create({
      data: {
        token: sha256Hex(refreshToken),
        userId: user.id,
        expiresAt: this.getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: this.mapUser(user),
    };
  }

  async logout(refreshToken: string) {
    // Logout revokes the refresh token (hashed lookup; missing → noop)
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { token: sha256Hex(refreshToken) },
        data: { revoked: true },
      });
    }
    return { message: 'Logged out successfully' };
  }

  async refresh(refreshToken: string) {
    // Check if refresh token is provided before db query
    if (!refreshToken) throw new UnauthorizedException('Invalid refresh token');

    // DB holds SHA-256 hashes only; hash the presented cookie first
    const hashedToken = sha256Hex(refreshToken);
    const token = await this.prisma.refreshToken.findUnique({
      where: { token: hashedToken },
    });

    // Validate existed token
    if (!token) throw new UnauthorizedException('Invalid refresh token');

    if (token.revoked) {
      // Reuse detection: a revoked token presented again means the token
      // family is compromised — revoke every live token of that user so both
      // the attacker and the legitimate client must re-authenticate.
      await this.prisma.refreshToken.updateMany({
        where: { userId: token.userId, revoked: false },
        data: { revoked: true },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected — all sessions revoked',
      );
    }
    if (token.expiresAt < new Date())
      throw new UnauthorizedException('Refresh token expired');

    // Rotation in one transaction so revoke + reissue never half-apply
    const newRefreshToken = this.generateRefreshToken();
    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { token: hashedToken },
        data: { revoked: true },
      }),
      this.prisma.refreshToken.create({
        data: {
          token: sha256Hex(newRefreshToken),
          userId: token.userId,
          expiresAt: this.getRefreshTokenExpiry(),
        },
      }),
    ]);

    const user = await this.prisma.user.findUnique({
      where: { id: token.userId },
    });

    if (!user) throw new UnauthorizedException('User not found');

    // New access token
    const accessToken = this.jwtService.sign({
      sub: user.id,
      role: user.role,
    });

    return {
      accessToken: accessToken,
      refreshToken: newRefreshToken,
      user: this.mapUser(user),
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupExpiredRefreshTokens() {
    await this.prisma.refreshToken.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });
  }

  private generateRefreshToken(): string {
    // Random string 64 hex chars = 256 bits entropy
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
  }

  private getRefreshTokenExpiry(): Date {
    // Calculate refresh token expiry
    const expiresIn = this.configService.get<string>(
      'REFRESH_TOKEN_EXPIRES_IN',
      '30d',
    );
    const ms = parseDuration(expiresIn);
    return new Date(Date.now() + ms);
  }

  /**
   * Refresh-cookie options derived from env: `maxAge` always matches the
   * configured refresh-token TTL (previously hardcoded 30 days), and
   * `secure` is forced on unless explicitly disabled.
   */
  getRefreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieSecure(),
      sameSite: 'strict',
      path: '/',
      maxAge: parseDuration(
        this.configService.get<string>('REFRESH_TOKEN_EXPIRES_IN', '30d'),
      ),
    };
  }

  getClearCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieSecure(),
      sameSite: 'strict',
      path: '/',
    };
  }

  private cookieSecure(): boolean {
    return this.configService.get<string>('COOKIE_SECURE', 'true') !== 'false';
  }

  private mapUser(user: User) {
    return {
      id: user.id,
      name: user.fullname,
      email: user.email,
      phone: user.phone,
      dob: user.dob,
      avatarUrl: user.avatarUrl,
      role: user.role,
    };
  }
}
