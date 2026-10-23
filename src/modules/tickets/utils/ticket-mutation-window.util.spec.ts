import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { requireModificationWindow } from './ticket-mutation-window.util';

describe('requireModificationWindow', () => {
  it('allows a change well before the cutoff', () => {
    expect(() =>
      requireModificationWindow(showtimeStartingInMinutes(120), 'modify'),
    ).not.toThrow();
  });

  it('rejects a change inside the last hour', () => {
    expect(() =>
      requireModificationWindow(showtimeStartingInMinutes(30), 'modify'),
    ).toThrow(AppException);
  });

  it('rejects a change right at the cutoff', () => {
    expect(() =>
      requireModificationWindow(showtimeStartingInMinutes(60), 'modify'),
    ).toThrow(AppException);
  });

  it('rejects a showtime that already started', () => {
    expect(() =>
      requireModificationWindow(showtimeStartingInMinutes(-5), 'modify'),
    ).toThrow(AppException);
  });

  it.each([
    [
      'transfer',
      'Ticket can no longer be transferred (inside 1 hour of showtime)',
    ],
    ['modify', 'Ticket can no longer be modified (inside 1 hour of showtime)'],
    ['cancel', 'Cancellation is available until 1 hour before showtime'],
  ] as const)('names the %s action in the rejection', (action, message) => {
    try {
      requireModificationWindow(showtimeStartingInMinutes(10), action);
      fail('expected the window guard to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(AppException);
      const body = (error as AppException).getResponse() as {
        error: { code: string; message: string };
      };
      expect(body.error.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
      expect(body.error.message).toBe(message);
    }
  });
});
