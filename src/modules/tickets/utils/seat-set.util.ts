/**
 * Order-insensitive comparison of two seat id lists. A request may repeat an
 * id (the caller dedupes) and the DB returns rows in any order, so equality is
 * over the sets, never the arrays.
 */
export function hasSameSeats(left: string[], right: string[]): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (leftSet.size !== rightSet.size) return false;
  return [...leftSet].every((seatId) => rightSet.has(seatId));
}
