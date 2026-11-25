import { resolveSettlementIdentity } from './settlement-identity.util';

const pay = (id: string) => ({ id });

describe('resolveSettlementIdentity', () => {
  it('uses the explicit settlement id even when a later duplicate also succeeded', () => {
    // The known-identity case: B captured late and carries its own refund,
    // but A is the payment that actually settled the order.
    const result = resolveSettlementIdentity('p-a', [pay('p-a'), pay('p-b')]);

    expect(result).toEqual({ resolved: true, payment: pay('p-a') });
  });

  it('resolves a legacy row whose single successful payment is provably the settler', () => {
    const result = resolveSettlementIdentity(null, [pay('p-only')]);

    expect(result).toEqual({ resolved: true, payment: pay('p-only') });
  });

  it('reports no payment when nothing ever succeeded', () => {
    const result = resolveSettlementIdentity(null, []);

    expect(result).toEqual({ resolved: true, payment: null });
  });

  it('refuses to guess when multiple successful payments make the winner ambiguous', () => {
    // Two captures both succeeded; without settledPaymentId nothing proves
    // which one won the conditional settle write. Timestamp order is not proof.
    const result = resolveSettlementIdentity(null, [pay('p-a'), pay('p-b')]);

    expect(result).toEqual({ resolved: false });
  });

  it('fails closed when the explicit id is not among the successful charges', () => {
    // Corrupt identity (e.g. the pointed payment was never captured): picking
    // a "closest" candidate would refund an arbitrary rail.
    const result = resolveSettlementIdentity('p-ghost', [pay('p-a')]);

    expect(result).toEqual({ resolved: false });
  });

  it('fails closed when the explicit id exists but nothing succeeded', () => {
    const result = resolveSettlementIdentity('p-a', []);

    expect(result).toEqual({ resolved: false });
  });
});
