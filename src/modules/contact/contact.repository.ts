import { Injectable } from '@nestjs/common';
import type { ContactMessageStatus } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ContactRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    name?: string | null;
    email: string;
    subject: string;
    message: string;
    userId?: string | null;
  }) {
    return this.prisma.contactMessage.create({ data });
  }

  /** Admin inbox: newest first, optional status filter, keyset-stable tiebreak. */
  listAdminMessages(params: {
    status?: ContactMessageStatus;
    skip: number;
    take: number;
  }) {
    return this.prisma.contactMessage.findMany({
      where: params.status ? { status: params.status } : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: params.skip,
      take: params.take,
    });
  }

  countAdminMessages(params: { status?: ContactMessageStatus }) {
    return this.prisma.contactMessage.count({
      where: params.status ? { status: params.status } : {},
    });
  }

  findById(id: string) {
    return this.prisma.contactMessage.findUnique({ where: { id } });
  }

  /**
   * Triage write — the id is the only condition, so a vanished row answers
   * `count === 0` and the service turns that into a 404.
   */
  updateStatus(id: string, status: ContactMessageStatus) {
    return this.prisma.contactMessage.updateMany({
      where: { id },
      data: { status },
    });
  }
}
