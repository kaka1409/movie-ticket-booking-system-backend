/**
 * Canonical write order for seat rows.
 *
 * PostgreSQL acquires row locks in the order the rows are written, so two
 * bookings that cover the same seats in a different order can take those locks
 * in opposite directions and deadlock (`40P01`). Sorting by seat id gives every
 * writer one single acquisition order.
 */
export function inSeatLockOrder<T extends { seatId: string }>(rows: T[]): T[] {
  return [...rows].sort((left, right) => {
    if (left.seatId === right.seatId) return 0;
    return left.seatId < right.seatId ? -1 : 1;
  });
}
