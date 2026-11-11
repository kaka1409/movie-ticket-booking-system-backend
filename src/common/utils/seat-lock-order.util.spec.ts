import { inSeatLockOrder } from './seat-lock-order.util';

describe('inSeatLockOrder', () => {
  it('sorts seat rows by id so every writer takes its locks in one order', () => {
    const rows = [{ seatId: 'c' }, { seatId: 'a' }, { seatId: 'b' }];

    expect(inSeatLockOrder(rows).map((row) => row.seatId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('keeps the caller’s array untouched (the sort is a copy)', () => {
    const rows = [{ seatId: 'b' }, { seatId: 'a' }];

    inSeatLockOrder(rows);

    expect(rows.map((row) => row.seatId)).toEqual(['b', 'a']);
  });

  it('preserves the rest of each row', () => {
    const ordered = inSeatLockOrder([
      { seatId: 'b', showtimeId: 's-1', bookingId: 'b-1' },
      { seatId: 'a', showtimeId: 's-1', bookingId: 'b-1' },
    ]);

    expect(ordered).toEqual([
      { seatId: 'a', showtimeId: 's-1', bookingId: 'b-1' },
      { seatId: 'b', showtimeId: 's-1', bookingId: 'b-1' },
    ]);
  });
});
