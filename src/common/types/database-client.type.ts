import type { Prisma } from 'src/generated/prisma/client';
import type { PrismaService } from 'src/database/prisma/prisma.service';

/**
 * Any Prisma client a repository can run on: the global client or the
 * transaction client handed down by `withTransaction` (service-owned boundary).
 */
export type DatabaseClient = Prisma.TransactionClient | PrismaService;
