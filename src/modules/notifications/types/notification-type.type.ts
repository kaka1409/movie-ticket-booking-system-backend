/**
 * Notification categories — free-form `Notification.type` string in the DB,
 * closed here so producers and the FE union stay in sync.
 */
export const NOTIFICATION_TYPES = [
  'success',
  'error',
  'warning',
  'info',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
