import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';
import type { EmailTokenPurpose } from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  getUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  getUserById(id: string, client: DatabaseClient = this.prisma) {
    return client.user.findUnique({ where: { id } });
  }

  getUserByGoogleSub(googleSub: string) {
    return this.prisma.user.findUnique({ where: { googleSub } });
  }

  /**
   * Account linking: stamp the proven Google `sub` onto an existing
   * password account. Only called after the Google ID token verified the
   * same email the account owns — the password stays valid.
   */
  linkGoogleSub(
    userId: string,
    googleSub: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.update({
      where: { id: userId },
      data: { googleSub },
    });
  }

  createUser(
    data: Prisma.UserCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.create({ data });
  }

  // ─── Email tokens ─────────────────────────────────────────────

  createEmailToken(
    data: {
      userId: string;
      purpose: EmailTokenPurpose;
      tokenHash: string;
      expiresAt: Date;
      /** VERIFY_NEW_EMAIL only: the address the consume step writes. */
      newEmail?: string;
    },
    client: DatabaseClient = this.prisma,
  ) {
    return client.emailToken.create({ data });
  }

  getEmailTokenByHash(tokenHash: string, client: DatabaseClient = this.prisma) {
    return client.emailToken.findUnique({ where: { tokenHash } });
  }

  /**
   * Conditional consume: only the caller that finds the row still live and
   * unexpired flips `usedAt`. `count === 0` means a parallel consume, an
   * expiry sweep or an earlier use already won.
   */
  consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.emailToken.updateMany({
      where: { id, purpose, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
  }

  /** Rotation: retire every still-live token of one purpose before minting a fresh one. */
  rotateEmailTokensForUser(
    userId: string,
    purpose: EmailTokenPurpose,
    usedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.emailToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt },
    });
  }

  /** Nightly sweep input: expired rows and already-consumed rows are both dead weight. */
  deleteStaleEmailTokens(now: Date) {
    return this.prisma.emailToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }] },
    });
  }

  /** Admin headcount for the bootstrap guard — create only when zero. */
  countAdmins(client: DatabaseClient = this.prisma) {
    return client.user.count({ where: { role: 'ADMIN' } });
  }

  /**
   * Env admin bootstrap: promote an existing account to ADMIN and stamp the
   * seeded credentials. Only ever called for the configured ADMIN_EMAIL —
   * other admins are never touched, so nothing can be demoted.
   * `passwordHash` is optional: the service skips it when the env password
   * already matches, so an admin's own password change is not reverted.
   */
  promoteUserToAdmin(
    userId: string,
    data: { passwordHash?: string; emailVerifiedAt: Date },
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.update({
      where: { id: userId },
      data: { role: 'ADMIN', ...data },
    });
  }

  updateUserPasswordHash(
    userId: string,
    passwordHash: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  /**
   * Email-change consume: the proven NEW address replaces `user.email` and
   * stamps `emailVerifiedAt` in the same write — the mailbox is proven, so
   * the account must never sit unverified on its new address.
   */
  updateUserEmailAndVerify(
    userId: string,
    email: string,
    emailVerifiedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.update({
      where: { id: userId },
      data: { email, emailVerifiedAt },
    });
  }

  /** Idempotent verify stamp: only the first consume writes `emailVerifiedAt`. */
  markEmailVerified(
    userId: string,
    emailVerifiedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt },
    });
  }

  createRefreshToken(
    data: { token: string; userId: string; expiresAt: Date },
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.create({ data });
  }

  getRefreshToken(token: string, client: DatabaseClient = this.prisma) {
    return client.refreshToken.findUnique({ where: { token } });
  }

  /** Logout: revoke by hash, returns the affected count. */
  revokeRefreshTokenByHash(token: string) {
    return this.prisma.refreshToken.updateMany({
      where: { token },
      data: { revoked: true, revokedAt: new Date() },
    });
  }

  /** Reuse detection: kill every still-live token of a user. */
  revokeAllActiveTokensForUser(
    userId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true, revokedAt: new Date() },
    });
  }

  /**
   * Serialise every rotation of one account on a transaction-scoped advisory
   * lock. Rotation is a read-then-write (read `revoked`, then revoke and mint),
   * so without it two parallel refreshes both pass the check and leave two live
   * tokens behind — which also defeats reuse detection in exactly the case it
   * exists for.
   */
  lockUserSessions(client: DatabaseClient, userId: string) {
    // The function returns `void` (OID 2278), which `$queryRaw` cannot
    // deserialize (P2010), so run it as a statement and drop the row count.
    return client.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
  }

  /**
   * Conditional revoke: only the caller that finds the row still live flips it.
   * `count === 0` means a parallel rotation already won.
   */
  revokeTokenIfActive(
    token: string,
    revokedAt: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refreshToken.updateMany({
      where: { token, revoked: false },
      data: { revoked: true, revokedAt },
    });
  }

  deleteExpiredRefreshTokens(now: Date) {
    return this.prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });
  }
}
