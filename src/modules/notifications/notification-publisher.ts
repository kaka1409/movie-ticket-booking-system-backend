import type { NotificationResponse } from './schemas/notification.response.schema';

/**
 * Transport-agnostic fan-out contract. `NotificationsService` depends on this
 * token, not on Socket.IO, so the service stays unit-testable and a dropped
 * socket layer can never break a business flow.
 */
export interface NotificationPublisher {
  emitToUser(userId: string, notification: NotificationResponse): void;
}

export const NOTIFICATION_PUBLISHER = 'NOTIFICATION_PUBLISHER';
