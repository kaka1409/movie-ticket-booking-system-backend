/** A booked seat's paid price, keyed by the seat type it was bought as. */
export interface SeatPriceSnapshot {
  seatTypeId: string;
  price: number;
}

/**
 * Prices for `nextSeatTypeIds`, taken from the booking's own snapshot — or
 * `null` when the two sets are not the same multiset of seat types.
 *
 * The multiset, not the price total, is the rule: `SeatType.basePrice` is
 * global and admin-editable, so comparing today's list price would turn a free
 * swap into a "price change" the day the price list moves. Matching types means
 * the customer pays exactly what they already paid; any type change has to go
 * through cancel + rebook until money movement exists.
 */
export function getSeatSwapPrices(
  snapshots: SeatPriceSnapshot[],
  nextSeatTypeIds: string[],
): number[] | null {
  if (snapshots.length !== nextSeatTypeIds.length) return null;

  const pricesByType = new Map<string, number[]>();
  for (const snapshot of snapshots) {
    const queue = pricesByType.get(snapshot.seatTypeId) ?? [];
    queue.push(snapshot.price);
    pricesByType.set(snapshot.seatTypeId, queue);
  }

  const prices: number[] = [];
  for (const seatTypeId of nextSeatTypeIds) {
    const queue = pricesByType.get(seatTypeId);
    if (!queue || queue.length === 0) return null;
    prices.push(queue.shift() as number);
  }
  return prices;
}
