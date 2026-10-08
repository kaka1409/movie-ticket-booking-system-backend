import { createHash } from 'crypto';

/**
 * SHA-256 hex digest — refresh tokens are stored hashed so a database leak
 * cannot be replayed as a live session (the raw token only ever exists in the
 * httpOnly cookie / the client).
 */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
