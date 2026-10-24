import { hasSameSeats } from './seat-set.util';

describe('hasSameSeats', () => {
  it('is order-insensitive', () => {
    expect(hasSameSeats(['s-1', 's-2'], ['s-2', 's-1'])).toBe(true);
  });

  it('ignores repeated ids on either side', () => {
    expect(hasSameSeats(['s-1', 's-1', 's-2'], ['s-2', 's-1'])).toBe(true);
  });

  it('rejects a different size', () => {
    expect(hasSameSeats(['s-1'], ['s-1', 's-2'])).toBe(false);
  });

  it('rejects a different member', () => {
    expect(hasSameSeats(['s-1', 's-2'], ['s-1', 's-3'])).toBe(false);
  });

  it('treats two empty lists as equal', () => {
    expect(hasSameSeats([], [])).toBe(true);
  });
});
