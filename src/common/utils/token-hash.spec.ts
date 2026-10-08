import { sha256Hex } from './token-hash';

describe('sha256Hex', () => {
  it('returns a deterministic 64-char hex digest', () => {
    const first = sha256Hex('some-refresh-token');
    const second = sha256Hex('some-refresh-token');
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });

  it('never embeds the raw input', () => {
    const input = 'some-refresh-token';
    expect(sha256Hex(input)).not.toContain(input);
  });

  it('distinguishes different tokens (no trivial collisions)', () => {
    expect(sha256Hex('token-a')).not.toBe(sha256Hex('token-b'));
  });
});
