import { Controller, Get } from '@nestjs/common';
import {
  HealthCheckService,
  HealthCheck,
  PrismaHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { PrismaService } from 'src/database/prisma/prisma.service';

/**
 * Liveness/readiness probe for load balancers — Terminus `pingCheck` against
 * PostgreSQL (SELECT 1). Public by design; failures surface as 503.
 */
@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly healthCheckService: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Liveness/readiness probe (DB connectivity)' })
  @ApiResponse({ status: 200, description: 'All checks passing' })
  @ApiResponse({ status: 503, description: 'One or more checks failing' })
  check() {
    return this.healthCheckService.check([
      () => this.prismaHealth.pingCheck('database', this.prisma),
    ]);
  }
}
