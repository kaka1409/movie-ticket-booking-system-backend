/** Booking history is immutable — `Restrict` FKs mean a referenced row can be
 * deactivated but not deleted. Shared by food + combo write paths. */
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { HttpStatus } from '@nestjs/common';

export function requireNotInUse(bookingCount: number, label: string): void {
  if (bookingCount > 0) {
    throw new AppException({
      code: ERROR_CODES.IN_USE,
      message: `${label} is referenced by ${bookingCount} booking(s) — deactivate it instead of deleting`,
      status: HttpStatus.CONFLICT,
    });
  }
}
