import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';

/** Any Prisma client — the global one or a transaction client. */
type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string, client: Db = this.prisma) {
    return client.user.findUnique({ where: { id } });
  }

  /** Exact-email lookup for transfer recipients — only the display fields. */
  findRecipientByEmail(email: string, client: Db = this.prisma) {
    return client.user.findUnique({
      where: { email },
      select: { id: true, fullname: true, email: true, avatarUrl: true },
    });
  }

  update(id: string, data: Prisma.UserUpdateInput, client: Db = this.prisma) {
    return client.user.update({ where: { id }, data });
  }
}
