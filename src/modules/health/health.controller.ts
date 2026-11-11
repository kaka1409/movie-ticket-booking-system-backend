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

  /**
   * Liveness: the process answers HTTP. Must never depend on PG/Redis — a
   * restart loop is the wrong answer to a database blip.
   */
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe (no dependencies)' })
  @ApiResponse({ status: 200, description: 'Process is up' })
  live() {
    return { status: 'ok' };
  }

  /**
   * Readiness: can this instance serve traffic right now? A failing dependency
   * removes it from the load balancer without killing it.
   */
  @Get('ready')
  @HealthCheck()
  @ApiOperation({ summary: 'Readiness probe (DB + Redis connectivity)' })
  @ApiResponse({ status: 200, description: 'All checks passing' })
  @ApiResponse({ status: 503, description: 'One or more checks failing' })
  ready() {
    return this.checkDatabaseAndRedis();
  }

  /** Backwards-compatible alias: the old probes and uptime checks hit `/health`. */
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
