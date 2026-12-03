import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { EmailDto } from './dto/email.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';

@ApiTags('Auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Register a new account' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Login to the system' })
  @ApiResponse({
    status: 200,
    description: 'Login successful, returns accessToken and user info',
  })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);

    res.cookie(
      'refreshToken',
      result.refreshToken,
      this.authService.buildRefreshTokenCookieOptions(),
    );

    return new SuccessResponse({
      accessToken: result.accessToken,
      user: result.user,
    });
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({
    summary:
      'Sign in / sign up with a Google Identity Services credential (ID token)',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful, returns accessToken and user info',
  })
  @ApiResponse({ status: 401, description: 'Credential invalid or unverified' })
  @ApiResponse({ status: 403, description: 'Account banned' })
  @ApiResponse({
    status: 409,
    description: 'Email linked to another Google account',
  })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async google(
    @Body() dto: GoogleLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.loginWithGoogle(dto);

    res.cookie(
      'refreshToken',
      result.refreshToken,
      this.authService.buildRefreshTokenCookieOptions(),
    );

    return new SuccessResponse({
      accessToken: result.accessToken,
      user: result.user,
    });
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({
    summary: 'Verify an email address with a token from the link',
  })
  @ApiResponse({ status: 200, description: 'Email verified' })
  @ApiResponse({ status: 400, description: 'Token invalid, used or expired' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({
    summary: 'Resend the verification email (always 200, owner-or-silent)',
  })
  @ApiResponse({ status: 200, description: 'Request accepted' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  resendVerification(@Body() dto: EmailDto) {
    return this.authService.resendVerification(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({
    summary: 'Request a password reset link (always 200, owner-or-silent)',
  })
  @ApiResponse({ status: 200, description: 'Request accepted' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  forgotPassword(@Body() dto: EmailDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({
    summary: 'Reset the password with a token; revokes every live session',
  })
  @ApiResponse({ status: 200, description: 'Password reset' })
  @ApiResponse({ status: 400, description: 'Token invalid, used or expired' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout from the system' })
  @ApiResponse({
    status: 200,
    description: 'Logout successful, refreshToken cookie cleared',
  })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refreshToken as string;
    const result = await this.authService.logout(refreshToken);

    res.clearCookie(
      'refreshToken',
      this.authService.buildClearRefreshCookieOptions(),
    );

    return new SuccessResponse(result);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({
    status: 200,
    description: 'New access token issued successfully',
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken as string;
    const result = await this.authService.rotateRefreshToken(refreshToken);

    res.cookie(
      'refreshToken',
      result.refreshToken,
      this.authService.buildRefreshTokenCookieOptions(),
    );

    return new SuccessResponse({
      accessToken: result.accessToken,
      user: result.user,
    });
  }
}
