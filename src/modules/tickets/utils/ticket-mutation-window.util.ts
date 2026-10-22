import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CANCELLATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import type { TicketMutationAction } from '../types/ticket-mutation-action.type';

const WINDOW_MESSAGES: Record<TicketMutationAction, string> = {
  transfer: 'Ticket can no longer be transferred (inside 1 hour of showtime)',
  modify: 'Ticket can no longer be modified (inside 1 hour of showtime)',
  cancel: 'Cancellation is available until 1 hour before showtime',
};

export function requireModificationWindow(
  showtime: { date: Date; startTime: Date },
  action: TicketMutationAction,
): void {
  const cutoff =
    getShowtimeStart(showtime).getTime() - CANCELLATION_WINDOW_SECONDS * 1000;
  if (Date.now() >= cutoff) {
    throw new AppException({
      code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
      message: WINDOW_MESSAGES[action],
      status: HttpStatus.CONFLICT,
    });
  }
}
