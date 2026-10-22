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
    const pool = new Pool({
      connectionString: configService.getOrThrow<string>('DATABASE_URL'),
      max: configService.get<number>('DB_POOL_MAX') ?? 10,
      connectionTimeoutMillis:
        configService.get<number>('DB_CONNECT_TIMEOUT_MS') ?? 5000,
      idleTimeoutMillis:
        configService.get<number>('DB_IDLE_TIMEOUT_MS') ?? 30_000,
      // Postgres renders timestamptz in the session timezone and
      // @prisma/adapter-pg drops the offset while parsing → a Bangkok session
      // reads every instant 7 h ahead. Pinning the session to UTC makes the
      // text always carry +00, so reads are true instants. `date`/`time`
      // columns carry no zone, so showtime wall-clock rendering is unchanged.
      // Hard-coded on purpose: a deployment setting must not turn the bug back
      // on. Remove only together with the showtime wall-clock convention.
      options: '-c timezone=UTC',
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
