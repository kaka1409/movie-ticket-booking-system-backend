import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { MUTATION_WINDOW_SECONDS } from 'src/common/constants/booking';
import { getShowtimeStart } from 'src/common/utils/showtime-time';
import type { TicketMutationAction } from '../types/ticket-mutation-action.type';

const WINDOW_MESSAGES: Record<TicketMutationAction, string> = {
  transfer: 'Ticket can no longer be transferred (inside 2 hours of showtime)',
  modify: 'Ticket can no longer be modified (inside 2 hours of showtime)',
  cancel: 'Cancellation is available until 2 hours before showtime',
};

/**
 * The one cutoff shared by every self-service ticket mutation: cancel, modify
 * and transfer all close 2 hours before the showtime starts, so the cinema
 * keeps a window in which the seat can still be resold.
 */
export function requireModificationWindow(
  showtime: { date: Date; startTime: Date },
  action: TicketMutationAction,
): void {
  const cutoff =
    getShowtimeStart(showtime).getTime() - MUTATION_WINDOW_SECONDS * 1000;
  if (Date.now() >= cutoff) {
    throw new AppException({
      code: ERROR_CODES.MODIFICATION_NOT_ALLOWED,
      message: WINDOW_MESSAGES[action],
      status: HttpStatus.CONFLICT,
    });
  }
}
