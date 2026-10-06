import { Injectable, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { User } from 'src/generated/prisma/client';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';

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

    // Generate access token and refresh token
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.generateRefreshToken();

    // Save refresh token to database
    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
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
    // Logout function will revoke the refresh token
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { token: refreshToken },
        data: { revoked: true },
      });
    }
    return { message: 'Logged out successfully' };
  }

  async refresh(refreshToken: string) {
    // Check if refresh token is provided before db query
    if (!refreshToken) throw new UnauthorizedException('Invalid refresh token');

    // Get token from database
    const token = await this.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });

    // Validate existed token
    if (!token) throw new UnauthorizedException('Invalid refresh token');
    if (token.revoked) throw new UnauthorizedException('Refresh token revoked');
    if (token.expiresAt < new Date())
      throw new UnauthorizedException('Refresh token expired');

    await this.prisma.refreshToken.update({
      where: { token: refreshToken },
      data: { revoked: true },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: token.userId },
    });

    if (!user) throw new UnauthorizedException('User not found');

    // New access token
    const accessToken = this.jwtService.sign({
      sub: user.id,
      role: user.role,
    });

    const newRefreshToken = this.generateRefreshToken();

    await this.prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: user.id,
        expiresAt: this.getRefreshTokenExpiry(),
      },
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
    const ms = this.parseDuration(expiresIn);
    return new Date(Date.now() + ms);
  }

  private parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)([dhms])$/);
    if (!match) return 30 * 24 * 60 * 60 * 1000; // default 30 days
    const value = parseInt(match[1]);
    switch (match[2]) {
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'm':
        return value * 60 * 1000;
      default:
        return 30 * 24 * 60 * 60 * 1000;
    }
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
