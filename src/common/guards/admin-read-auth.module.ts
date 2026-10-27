import { Module } from '@nestjs/common';
import { AdminReadAuthGuard } from './admin-read-auth.guard';

/**
 * Shared provider for admin GET cookie-fallback auth. Imported by every module
 * whose controller exposes an admin read (`@Public()` + `@UseGuards`).
 */
@Module({
  providers: [AdminReadAuthGuard],
  exports: [AdminReadAuthGuard],
})
export class AdminReadAuthModule {}
