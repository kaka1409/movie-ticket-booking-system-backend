import { getSeatSwapPrices } from './seat-type-mix.util';

const STANDARD = 'type-standard';
const VIP = 'type-vip';

describe('getSeatSwapPrices', () => {
  it('returns the paid prices when every new seat has a matching type', () => {
    const snapshots = [
      { seatTypeId: STANDARD, price: 70_000 },
      { seatTypeId: VIP, price: 120_000 },
    ];

    expect(getSeatSwapPrices(snapshots, [VIP, STANDARD])).toEqual([
      120_000, 70_000,
    ]);
  });

  it('pairs duplicates of the same type one for one', () => {
    const snapshots = [
      { seatTypeId: STANDARD, price: 70_000 },
      { seatTypeId: STANDARD, price: 75_000 },
    ];

    expect(getSeatSwapPrices(snapshots, [STANDARD, STANDARD])).toEqual([
      70_000, 75_000,
    ]);
  });

  it('rejects a different type at the same price (no money can change hands)', () => {
    const snapshots = [{ seatTypeId: STANDARD, price: 70_000 }];

    expect(getSeatSwapPrices(snapshots, [VIP])).toBeNull();
  });

  it('rejects a swap that changes the number of seats', () => {
    const snapshots = [{ seatTypeId: STANDARD, price: 70_000 }];

    expect(getSeatSwapPrices(snapshots, [STANDARD, STANDARD])).toBeNull();
  });

  it('keeps the snapshot price, not the current list price', () => {
    const snapshots = [{ seatTypeId: STANDARD, price: 60_000 }];

    expect(getSeatSwapPrices(snapshots, [STANDARD])).toEqual([60_000]);
  });
});
