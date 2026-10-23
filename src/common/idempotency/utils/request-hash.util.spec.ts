import { hashRequest } from './request-hash.util';

describe('hashRequest', () => {
  const base = {
    params: { bookingId: 'b-1' },
    query: {},
    body: { seatIds: ['s-1', 's-2'], paymentMethod: 'momo' },
  };

  it('is stable across object key order', () => {
    const reordered = {
      params: { bookingId: 'b-1' },
      query: {},
      body: { paymentMethod: 'momo', seatIds: ['s-1', 's-2'] },
    };

    expect(hashRequest(reordered)).toBe(hashRequest(base));
  });

  it('changes when the body changes', () => {
    const other = {
      ...base,
      body: { seatIds: ['s-1'], paymentMethod: 'momo' },
    };

    expect(hashRequest(other)).not.toBe(hashRequest(base));
  });

  it('covers route params, so another resource is never replayed', () => {
    const other = { ...base, params: { bookingId: 'b-2' } };

    expect(hashRequest(other)).not.toBe(hashRequest(base));
  });

  it('returns a sha256 hex digest', () => {
    expect(hashRequest(base)).toMatch(/^[0-9a-f]{64}$/);
  });
});
