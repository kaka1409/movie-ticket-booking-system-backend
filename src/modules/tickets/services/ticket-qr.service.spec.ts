import { TicketQrService } from './ticket-qr.service';

// @nestjs/config ships ESM-only — same mock trick as cache.interceptor.spec.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

function service() {
  const config = { getOrThrow: () => 'test-secret-32-chars-minimum!!' };
  return new TicketQrService(
    config as unknown as import('@nestjs/config').ConfigService,
  );
}

describe('TicketQrService', () => {
  it('mints unique 43-char base64url tokens', () => {
    const qr = service();
    const a = qr.mint();
    const b = qr.mint();

    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(b).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it('round-trips a payload it built', () => {
    const qr = service();
    const token = qr.mint();
    const payload = qr.buildPayload('ticket-1', token);

    expect(qr.verify(payload)).toEqual({
      ticketId: 'ticket-1',
      qrToken: token,
    });
  });

  it('rejects a transplanted token (signature binds token to ticket id)', () => {
    const qr = service();
    const payload = qr.buildPayload('ticket-1', qr.mint());
    const [, token, signature] = payload.split('.');

    // Attacker keeps a valid token+signature but swaps the ticket id.
    expect(qr.verify(`ticket-2.${token}.${signature}`)).toBeNull();
  });

  it('rejects malformed payloads without throwing', () => {
    const qr = service();

    expect(qr.verify('not-a-payload')).toBeNull();
    expect(qr.verify('a.b')).toBeNull();
    expect(qr.verify('a.b.c.d')).toBeNull();
    expect(qr.verify('..')).toBeNull();
  });
});
