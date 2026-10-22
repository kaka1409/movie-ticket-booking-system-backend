import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class IdempotencyRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.IdempotencyKeyUncheckedCreateInput) {
    return this.prisma.idempotencyKey.create({ data });
  }

  findByKey(userId: string, route: string, key: string) {
    return this.prisma.idempotencyKey.findUnique({
      where: { userId_route_key: { userId, route, key } },
    });
  }

  complete(id: string, responseBody: Prisma.InputJsonValue, expiresAt: Date) {
    return this.prisma.idempotencyKey.updateMany({
      where: { id, status: 'in_progress' },
      data: { status: 'completed', responseBody, expiresAt },
    });
  }

  /**
   * Conditional takeover of a lock whose owner is gone: only one contender can
   * match `updatedAt <= staleBefore`, and the refresh restarts the TTL.
   */
  takeOver(
    id: string,
    staleBefore: Date,
    requestHash: string,
    expiresAt: Date,
  ) {
    return this.prisma.idempotencyKey.updateMany({
      where: { id, status: 'in_progress', updatedAt: { lte: staleBefore } },
      data: { requestHash, expiresAt },
    });
  }

  deleteById(id: string) {
    return this.prisma.idempotencyKey.deleteMany({ where: { id } });
  }

  purgeExpired(now: Date) {
    return this.prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lte: now } },
    });
  }
}
