import { Module } from '@nestjs/common';
import { AdminDashboardController } from './admin-dashboard.controller';
import { DashboardService } from './dashboard.service';
import { DashboardRepository } from './dashboard.repository';
import { PaymentsModule } from 'src/modules/payments/payments.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [PaymentsModule, AdminReadAuthModule],
  controllers: [AdminDashboardController],
  providers: [DashboardService, DashboardRepository],
})
export class DashboardModule {}
