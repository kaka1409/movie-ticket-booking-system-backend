import type { NotificationResponse } from '../schemas/notification.response.schema';

/**
 * A notice whose row is committed, waiting to be pushed. The wire payload does
 * not carry the recipient, so the pair travels together to the publisher.
 */
export interface DeliveredNotice {
  userId: string;
  payload: NotificationResponse;
}
