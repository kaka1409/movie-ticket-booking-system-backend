import {
  Injectable,
  Logger,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import type { CookieOptions } from 'express';
import { AuthRepository } from './auth.repository';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { EmailDto } from './dto/email.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from 'src/modules/users/dto/change-password.dto';
import { ChangeEmailDto } from 'src/modules/users/dto/change-email.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { verifyGoogleIdToken } from './utils/google-id-token.util';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { parseDuration } from 'src/common/utils/duration';
import { sha256Hex } from 'src/common/utils/token-hash';
import type { SupportedLocale } from 'src/common/utils/locale';
import { EmailTokenPurpose } from 'src/generated/prisma/client';
import { MailService } from 'src/integrations/mail/mail.service';
import { renderVerifyEmail } from 'src/integrations/mail/templates/verify-email.template';
import { renderResetPassword } from 'src/integrations/mail/templates/reset-password.template';
import { UserResponseSchema } from 'src/modules/users/schemas/user.response.schema';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import type { RotationOutcome } from './types/rotation-outcome.type';

function invalidEmailToken(): AppException {
  return new AppException({
    code: ERROR_CODES.EMAIL_TOKEN_INVALID,
    message: 'This link is invalid or has expired',
    status: HttpStatus.BAD_REQUEST,
  });
}

/**
 * How long after a revoke a repeated presentation still counts as a parallel
 * request from the same client instead of a stolen token. Two tabs mounting at
 * once routinely race one refresh: the loser is treated as `raced` (401, family
 * intact). A replay outside this window is theft and revokes every session.
 */
export const REUSE_GRACE_MS = 10_000;

/**
 * Auth mail renders in Vietnamese: `User` has no locale column and the
 * product is VN-first — same choice as the e-ticket outbox.
 */
const AUTH_MAIL_LOCALE: SupportedLocale = 'vn';

const VERIFY_EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_PASSWORD_TOKEN_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class AuthService implements OnApplicationBootstrap {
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
    private readonly mailService: MailService,
  ) {}

  /**
   * Env-seeded admin (option A): when the ADMIN_* group is configured the
   * matching account is created — or an existing one promoted — as ADMIN on
   * every boot. Two guards keep it from fighting the app's own flows:
   *
   * - No user at ADMIN_EMAIL but admins already exist → skip the create.
   *   Otherwise an admin who changed their email would resurrect a fresh
   *   ADMIN (with the env password) at the abandoned address next boot.
   * - An existing user's password is only rewritten when the env password
   *   actually differs — `PATCH /user/password` must not be reverted by a
   *   redeploy.
   *
   * Idempotent, never touches other users' roles, never logs the password,
   * and a DB failure only warns: bootstrap must not keep the API down.
   */
  async onApplicationBootstrap() {
    const email = this.configService.get<string>('ADMIN_EMAIL');
    const password = this.configService.get<string>('ADMIN_PASSWORD');
    const fullname = this.configService.get<string>('ADMIN_FULLNAME');
    // env.validation enforces all-or-nothing; a partial group cannot reach
    // here, but a missing value still means "no bootstrap configured".
    if (!email || !password || !fullname) return;

    try {
      const existing = await this.authRepository.getUserByEmail(email);
      if (!existing) {
        const adminCount = await this.authRepository.countAdmins();
        if (adminCount > 0) {
          this.logger.warn(
            `admin bootstrap: no user at ${email} but ${adminCount} admin(s) exist — skipping create (email changed?)`,
          );
          return;
        }
        await this.authRepository.createUser({
          fullname,
          email,
          passwordHash: await bcrypt.hash(password, 10),
          role: 'ADMIN',
          emailVerifiedAt: new Date(),
        });
        this.logger.log(`admin bootstrap: created admin account ${email}`);
        return;
      }
      const passwordHash = (await bcrypt.compare(
        password,
        existing.passwordHash,
      ))
        ? undefined
        : await bcrypt.hash(password, 10);
      await this.authRepository.promoteUserToAdmin(existing.id, {
        passwordHash,
        emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
      });
      this.logger.log(`admin bootstrap: ensured admin account ${email}`);
    } catch (error) {
      this.logger.error(
        `admin bootstrap failed for ${email}: ${
          error instanceof Error ? error.message : 'unknown error'
        } — continuing boot`,
      );
    }
  }

  async register(dto: RegisterDto) {
    const existingEmail = await this.authRepository.getUserByEmail(dto.email);

    if (existingEmail)
      throw new AppException({
        code: ERROR_CODES.EMAIL_EXISTS,
        message: 'Email already exists',
        status: HttpStatus.CONFLICT,
      });

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const verifyToken = this.generateSecureToken();

    // User and its verification token commit together: a token-less account
    // could never log in, so the pair must not be splittable.
    const created = await this.authRepository.withTransaction(
      async (client) => {
        const user = await this.authRepository.createUser(
          {
            fullname: dto.fullname,
            email: dto.email,
            phone: dto.phone,
            passwordHash: passwordHash,
          },
          client,
        );
        await this.authRepository.createEmailToken(
          {
            userId: user.id,
            purpose: EmailTokenPurpose.VERIFY_EMAIL,
            tokenHash: sha256Hex(verifyToken),
            expiresAt: new Date(Date.now() + VERIFY_EMAIL_TOKEN_TTL_MS),
          },
          client,
        );
        return user;
      },
    );

    // Delivery is best-effort: the account exists either way and the user can
    // resend from /resend-verification, so a provider failure only warns.
    await this.sendVerifyEmail(created, verifyToken);

    this.logger.log(`register success: user=${created.id} email=${dto.email}`);
    return { message: 'User registered successfully' };
  }

  /**
   * Consume an email token and act on its purpose. VERIFY_EMAIL stamps
   * `emailVerifiedAt`; VERIFY_NEW_EMAIL rewrites `user.email` to the
   * proven new address (and revokes every session, same rule as a
   * password reset). The consume is a conditional `updateMany` — a
   * replayed, expired or already-used token answers the same 400 as an
   * unknown one. A P2002 on the new address surfaces through the global
   * Prisma filter as 409 EMAIL_EXISTS.
   */
  async verifyEmail(dto: VerifyEmailDto) {
    const record = await this.authRepository.getEmailTokenByHash(
      sha256Hex(dto.token),
    );
    if (
      !record ||
      (record.purpose !== EmailTokenPurpose.VERIFY_EMAIL &&
        record.purpose !== EmailTokenPurpose.VERIFY_NEW_EMAIL)
    ) {
      throw invalidEmailToken();
    }
    if (record.purpose === EmailTokenPurpose.VERIFY_NEW_EMAIL) {
      return this.consumeNewEmailVerification(record);
    }

    const now = new Date();
    await this.authRepository.withTransaction(async (client) => {
      const consumed = await this.authRepository.consumeEmailToken(
        record.id,
        EmailTokenPurpose.VERIFY_EMAIL,
        now,
        client,
      );
      if (consumed.count === 0) throw invalidEmailToken();
      await this.authRepository.markEmailVerified(record.userId, now, client);
    });

    this.logger.log(`email verified: user=${record.userId}`);
    return { message: 'Email verified successfully' };
  }

  /**
   * Authenticated password change: prove the current password, then write
   * the new hash and revoke every live session in ONE transaction — same
   * contract as reset-password, so a stolen session dies with the change.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.authRepository.getUserById(userId);
    if (!user) throw new NotFoundException('User not found');
    // A ban revokes refresh tokens but a live access token survives until
    // expiry — credential mutations stay closed for banned accounts.
    if (user.status === 'banned') {
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const isValid = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!isValid) {
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Current password is incorrect',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.authRepository.withTransaction(async (client) => {
      await this.authRepository.updateUserPasswordHash(
        userId,
        passwordHash,
        client,
      );
      await this.authRepository.revokeAllActiveTokensForUser(userId, client);
    });

    this.logger.log(`password changed: user=${userId}`);
    return { message: 'Password updated successfully' };
  }

  /**
   * Authenticated email change, step 1: prove the current password, then
   * mint a VERIFY_NEW_EMAIL token carrying the target address and mail the
   * link to the NEW mailbox — only its owner can complete the switch. The
   * account's email is untouched until /verify-email consumes the token.
   */
  async requestEmailChange(userId: string, dto: ChangeEmailDto) {
    const user = await this.authRepository.getUserById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.status === 'banned') {
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) {
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Password is incorrect',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    if (dto.newEmail === user.email) {
      throw new AppException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New email must be different from the current one',
        status: HttpStatus.BAD_REQUEST,
      });
    }
    const taken = await this.authRepository.getUserByEmail(dto.newEmail);
    if (taken) {
      throw new AppException({
        code: ERROR_CODES.EMAIL_EXISTS,
        message: 'Email already exists',
        status: HttpStatus.CONFLICT,
      });
    }

    const rawToken = this.generateSecureToken();
    await this.authRepository.withTransaction(async (client) => {
      await this.authRepository.rotateEmailTokensForUser(
        userId,
        EmailTokenPurpose.VERIFY_NEW_EMAIL,
        new Date(),
        client,
      );
      await this.authRepository.createEmailToken(
        {
          userId,
          purpose: EmailTokenPurpose.VERIFY_NEW_EMAIL,
          tokenHash: sha256Hex(rawToken),
          newEmail: dto.newEmail,
          expiresAt: new Date(Date.now() + VERIFY_EMAIL_TOKEN_TTL_MS),
        },
        client,
      );
    });

    // Delivery goes to the NEW address — that is the mailbox being proven.
    // Best-effort like every auth mail: the token row is already committed.
    const rendered = renderVerifyEmail(
      {
        name: user.fullname,
        verificationUrl: `${this.feBaseUrl()}/verify-email?token=${rawToken}`,
      },
      AUTH_MAIL_LOCALE,
    );
    const result = await this.mailService.sendEmail({
      to: dto.newEmail,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (!result.success) {
      this.logger.warn(
        `mail send failed: user=${userId} to=${dto.newEmail} error=${result.error}`,
      );
    }

    this.logger.log(`email change requested: user=${userId}`);
    return {
      message: 'Verification link sent to the new email address',
    };
  }

  /**
   * VERIFY_NEW_EMAIL consume: rewrite `user.email` to the token's stored
   * `newEmail`, stamp `emailVerifiedAt` and revoke every live session — all
   * in one transaction with the conditional consume. Same fencing as
   * verify-email: `count === 0` answers the shared 400.
   */
  private async consumeNewEmailVerification(record: {
    id: string;
    userId: string;
    newEmail: string | null;
  }) {
    if (!record.newEmail) throw invalidEmailToken();

    const now = new Date();
    await this.authRepository.withTransaction(async (client) => {
      const consumed = await this.authRepository.consumeEmailToken(
        record.id,
        EmailTokenPurpose.VERIFY_NEW_EMAIL,
        now,
        client,
      );
      if (consumed.count === 0) throw invalidEmailToken();
      await this.authRepository.updateUserEmailAndVerify(
        record.userId,
        record.newEmail as string,
        now,
        client,
      );
      await this.authRepository.revokeAllActiveTokensForUser(
        record.userId,
        client,
      );
    });

    this.logger.log(`email changed: user=${record.userId}`);
    return { message: 'Email updated successfully' };
  }

  /**
   * Owner-or-silent semantics: the answer is always 200 so the endpoint never
   * leaks which emails have accounts. Only an existing, still-unverified
   * account gets a fresh token — rotation retires every live VERIFY_EMAIL
   * token first so only the newest link works.
   */
  async resendVerification(dto: EmailDto) {
    const user = await this.authRepository.getUserByEmail(dto.email);

    if (user && user.emailVerifiedAt === null) {
      const rawToken = this.generateSecureToken();
      await this.authRepository.withTransaction(async (client) => {
        await this.authRepository.rotateEmailTokensForUser(
          user.id,
          EmailTokenPurpose.VERIFY_EMAIL,
          new Date(),
          client,
        );
        await this.authRepository.createEmailToken(
          {
            userId: user.id,
            purpose: EmailTokenPurpose.VERIFY_EMAIL,
            tokenHash: sha256Hex(rawToken),
            expiresAt: new Date(Date.now() + VERIFY_EMAIL_TOKEN_TTL_MS),
          },
          client,
        );
      });
      await this.sendVerifyEmail(user, rawToken);
    }

    return {
      message:
        'If an unverified account exists for this email, a new verification link has been sent',
    };
  }

  /**
   * Same owner-or-silent contract as resend-verification. Unverified accounts
   * are allowed: completing a reset proves mailbox ownership, which is the
   * same thing verification proves.
   */
  async forgotPassword(dto: EmailDto) {
    const user = await this.authRepository.getUserByEmail(dto.email);

    if (user) {
      const rawToken = this.generateSecureToken();
      await this.authRepository.withTransaction(async (client) => {
        await this.authRepository.rotateEmailTokensForUser(
          user.id,
          EmailTokenPurpose.RESET_PASSWORD,
          new Date(),
          client,
        );
        await this.authRepository.createEmailToken(
          {
            userId: user.id,
            purpose: EmailTokenPurpose.RESET_PASSWORD,
            tokenHash: sha256Hex(rawToken),
            expiresAt: new Date(Date.now() + RESET_PASSWORD_TOKEN_TTL_MS),
          },
          client,
        );
      });
      await this.sendResetPasswordEmail(user, rawToken);
    }

    return {
      message:
        'If an account exists for this email, a password reset link has been sent',
    };
  }

  /**
   * Consume a RESET_PASSWORD token, write the new hash and revoke every live
   * session in ONE transaction — a stolen session must die with the reset, so
   * the three writes can never commit apart. `count === 0` on the consume
   * means the token was already used or expired: same 400 either way.
   */
  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.findEmailTokenByRaw(
      dto.token,
      EmailTokenPurpose.RESET_PASSWORD,
    );

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const now = new Date();
    await this.authRepository.withTransaction(async (client) => {
      const consumed = await this.authRepository.consumeEmailToken(
        record.id,
        EmailTokenPurpose.RESET_PASSWORD,
        now,
        client,
      );
      if (consumed.count === 0) throw invalidEmailToken();
      // Consuming a reset token proves mailbox ownership — same stamp as
      // verify-email, so a reset account is never left unverified.
      await this.authRepository.markEmailVerified(record.userId, now, client);
      await this.authRepository.updateUserPasswordHash(
        record.userId,
        passwordHash,
        client,
      );
      await this.authRepository.revokeAllActiveTokensForUser(
        record.userId,
        client,
      );
    });

    this.logger.log(`password reset: user=${record.userId}`);
    return { message: 'Password reset successfully' };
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

    // After the password check on purpose: an unverified verdict must never
    // leak to someone probing with a wrong password.
    if (user.emailVerifiedAt === null) {
      this.logger.warn(
        `login refused: user=${user.id} reason=email_unverified`,
      );
      throw new AppException({
        code: ERROR_CODES.EMAIL_NOT_VERIFIED,
        message: 'Please verify your email before logging in',
        status: HttpStatus.FORBIDDEN,
      });
    }

    this.logger.log(`login success: user=${user.id} email=${user.email}`);
    return this.issueSession(user);
  }

  /**
   * Google Sign-In (GIS credential flow). The FE posts the ID-token
   * `credential`; we verify it against Google's JWKS (signature + iss +
   * aud + exp) and require `email_verified === true`, then resolve the
   * account in three steps:
   *
   * 1. `google_sub` match → that account logs in.
   * 2. Email match on a verified, unlinked account → link `google_sub`,
   *    password login keeps working.
   * 3. Otherwise → create a USER account (random unusable password hash,
   *    `emailVerifiedAt = now` — Google already proved the mailbox).
   *
   * Every path ends in the same access-token + refresh-cookie session as
   * password login; a banned account is refused exactly like `login`.
   */
  async loginWithGoogle(dto: GoogleLoginDto) {
    const audiences = this.googleAudiences();
    if (audiences.length === 0) {
      // Misconfiguration, not a bad credential — but the wire answer stays
      // the same 401 so the endpoint never advertises its config state.
      this.logger.error('google sign-in attempted but GOOGLE_CLIENT_ID* unset');
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    let identity;
    try {
      identity = await verifyGoogleIdToken(dto.credential, audiences);
    } catch (error) {
      this.logger.warn(
        `google sign-in failed: ${error instanceof Error ? error.message : 'bad credential'}`,
      );
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    if (!identity.emailVerified) {
      this.logger.warn(
        `google sign-in refused: sub=${identity.sub} unverified`,
      );
      throw new AppException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    let user = await this.authRepository.getUserByGoogleSub(identity.sub);

    if (!user) {
      const byEmail = await this.authRepository.getUserByEmail(identity.email);
      if (byEmail) {
        if (byEmail.googleSub && byEmail.googleSub !== identity.sub) {
          // The mailbox belongs to a different Google identity — linking
          // would let one Google account hijack another's login path.
          this.logger.warn(
            `google sign-in conflict: email=${identity.email} linked to another sub`,
          );
          throw new AppException({
            code: ERROR_CODES.CONFLICT,
            message: 'This email is linked to a different Google account',
            status: HttpStatus.CONFLICT,
          });
        }
        if (byEmail.emailVerifiedAt === null) {
          // Linking stamps nothing on email_verified_at; an unverified
          // password account must verify (or reset) before Google can join.
          throw new AppException({
            code: ERROR_CODES.EMAIL_NOT_VERIFIED,
            message: 'Please verify your email before logging in',
            status: HttpStatus.FORBIDDEN,
          });
        }
        user = await this.authRepository.linkGoogleSub(
          byEmail.id,
          identity.sub,
        );
        this.logger.log(`google account linked: user=${byEmail.id}`);
      } else {
        user = await this.authRepository.createUser({
          fullname: identity.name?.trim() || identity.email.split('@')[0],
          email: identity.email,
          // Random secret nobody knows — the account can never password-login
          // until the owner sets one via forgot-password.
          passwordHash: await bcrypt.hash(
            crypto.randomBytes(32).toString('hex'),
            10,
          ),
          googleSub: identity.sub,
          role: 'USER',
          emailVerifiedAt: new Date(),
        });
        this.logger.log(`google sign-in created user=${user.id}`);
      }
    }

    if (user.status === 'banned') {
      this.logger.warn(`google sign-in refused: user=${user.id} reason=banned`);
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    this.logger.log(`google sign-in success: user=${user.id}`);
    return this.issueSession(user);
  }

  /**
   * Allowed `aud` values for Google ID tokens: GOOGLE_CLIENT_ID plus any
   * comma-separated extras in GOOGLE_CLIENT_IDS (staging/prod pairs).
   */
  private googleAudiences(): string[] {
    const extra = this.configService.get<string>('GOOGLE_CLIENT_IDS') ?? '';
    return [
      ...new Set(
        [
          this.configService.get<string>('GOOGLE_CLIENT_ID'),
          ...extra.split(','),
        ]
          .map((value) => value?.trim())
          .filter((value): value is string => Boolean(value)),
      ),
    ];
  }

  /**
   * Shared session mint for every credential path (password + Google):
   * sign the access token, store the sha256 of a fresh refresh token and
   * return the same wire shape `login` has always produced.
   */
  private async issueSession(user: {
    id: string;
    role: string;
    [key: string]: unknown;
  }) {
    const accessToken = this.jwtService.sign({ sub: user.id, role: user.role });
    const refreshToken = this.generateSecureToken();

    await this.authRepository.createRefreshToken({
      token: sha256Hex(refreshToken),
      userId: user.id,
      expiresAt: this.computeRefreshTokenExpiry(),
    });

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

    const newRefreshToken = this.generateSecureToken();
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

  /** Same nightly sweep for email tokens: expired or already-consumed rows are dead weight. */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupExpiredEmailTokens() {
    await this.redisLock.withLock(
      'cron:auth:cleanup-expired-email-tokens',
      600_000, // 10 minutes TTL
      async () => {
        const { count } = await this.authRepository.deleteStaleEmailTokens(
          new Date(),
        );

        this.logger.log(`cleanup: ${count} stale email tokens`);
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

  /**
   * Raw token → stored row. Unknown hash and wrong purpose answer the same
   * 400 — the endpoint must not reveal which half of the pair was wrong. The
   * liveness check still happens inside the transaction via
   * `consumeEmailToken`, so this read is only a lookup, never the guard.
   */
  private async findEmailTokenByRaw(
    rawToken: string,
    purpose: EmailTokenPurpose,
  ) {
    const record = await this.authRepository.getEmailTokenByHash(
      sha256Hex(rawToken),
    );
    if (!record || record.purpose !== purpose) throw invalidEmailToken();
    return record;
  }

  private async sendVerifyEmail(
    user: { id: string; email: string; fullname: string },
    rawToken: string,
  ) {
    const rendered = renderVerifyEmail(
      {
        name: user.fullname,
        verificationUrl: `${this.feBaseUrl()}/verify-email?token=${rawToken}`,
      },
      AUTH_MAIL_LOCALE,
    );
    await this.deliverMail(user, rendered);
  }

  private async sendResetPasswordEmail(
    user: { id: string; email: string; fullname: string },
    rawToken: string,
  ) {
    const rendered = renderResetPassword(
      {
        name: user.fullname,
        resetUrl: `${this.feBaseUrl()}/reset-password?token=${rawToken}`,
      },
      AUTH_MAIL_LOCALE,
    );
    await this.deliverMail(user, rendered);
  }

  /** A refused send is logged, never thrown — the owning flow already committed. */
  private async deliverMail(
    user: { id: string; email: string },
    rendered: { subject: string; html: string; text: string },
  ) {
    const result = await this.mailService.sendEmail({
      to: user.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (!result.success) {
      this.logger.warn(
        `mail send failed: user=${user.id} to=${user.email} error=${result.error}`,
      );
    }
  }

  private feBaseUrl(): string {
    return (
      this.configService.get<string>('FE_BASE_URL') ?? 'http://localhost:3000'
    );
  }

  private generateSecureToken(): string {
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
