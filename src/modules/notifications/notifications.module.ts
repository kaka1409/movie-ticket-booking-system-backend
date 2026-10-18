import { Module } from '@nestjs/common';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { AuthModule } from '../auth/auth.module';
import { NOTIFICATION_PUBLISHER } from './notification-publisher';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsRepository } from './notifications.repository';
import { NotificationsService } from './notifications.service';

/**
 * REST list/mark-read plus the Socket.IO push layer. Imported by the modules
 * that produce notifications (Payments, Tickets) from a single direction, so
 * no import cycle is possible (this module depends only on AuthModule).
 */
@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationsRepository,
    NotificationsGateway,
    ReadAuthGuard,
    { provide: NOTIFICATION_PUBLISHER, useExisting: NotificationsGateway },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
