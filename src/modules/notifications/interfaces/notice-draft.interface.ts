import type { NotificationCode } from '../types/notification-code.type';
import type { NotificationParams } from './notification-params.interface';

/** What a producer hands `deliverWithin`: the notice code plus its display data. */
export interface NoticeDraft {
  code: NotificationCode;
  params: NotificationParams;
}
