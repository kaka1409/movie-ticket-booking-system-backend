import { Controller, Get } from '@nestjs/common';
import {
  HealthCheckService,
  HealthIndicatorService,
  HealthCheck,
  PrismaHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { RedisService } from 'src/integrations/redis/redis.service';

/**
 * Public Terminus probe: PG SELECT 1 + Redis PING (503 on fail). Redis
 * separate — API runs w/o it but holds/cache stop.
 */
@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly healthCheckService: HealthCheckService,
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({
    summary: 'Liveness/readiness probe (DB + Redis connectivity)',
  })
  @ApiResponse({ status: 200, description: 'All checks passing' })
  @ApiResponse({ status: 503, description: 'One or more checks failing' })
  checkDatabaseAndRedis() {
    return this.healthCheckService.check([
      () => this.prismaHealth.pingCheck('database', this.prisma),
      () =>
        this.healthIndicatorService
          .check('redis')
          .attempt(async () => {
            await this.redis.ping();
            return { target: this.redis.describeConnection() };
          })
          .withTimeout(3_000),
    ]);
  }
}
