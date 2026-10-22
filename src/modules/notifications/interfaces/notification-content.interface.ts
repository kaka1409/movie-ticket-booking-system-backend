import type { NotificationType } from '../types/notification-type.type';

/** Rendered notification content for one locale. */
export interface NotificationContent {
  type: NotificationType;
  title: string;
  message: string;
  href: string | null;
  actionLabel: string | null;
}
