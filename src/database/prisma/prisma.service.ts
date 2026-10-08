import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly pool: Pool;

  constructor(configService: ConfigService) {
    // ConfigService is resolved before PrismaService; env was validated
    // fail-fast by the zod schema at ConfigModule boot time.
    const pool = new Pool({
      connectionString: configService.getOrThrow<string>('DATABASE_URL'),
      max: configService.get<number>('DB_POOL_MAX') ?? 10,
      connectionTimeoutMillis:
        configService.get<number>('DB_CONNECT_TIMEOUT_MS') ?? 5000,
      idleTimeoutMillis:
        configService.get<number>('DB_IDLE_TIMEOUT_MS') ?? 30_000,
    });

    const adapter = new PrismaPg(pool);
    super({ adapter });

    this.pool = pool;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
