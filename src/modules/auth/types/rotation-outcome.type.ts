import type { AuthRepository } from '../auth.repository';

/** The account row a rotation needs to sign an access token for. */
export type RotationUser = NonNullable<
  Awaited<ReturnType<AuthRepository['getUserById']>>
>;

/**
 * Everything a refresh rotation can end up as, decided **inside** the
 * transaction so no token is ever minted for a state that is already refused.
 */
export type RotationOutcome =
  | { outcome: 'invalid' }
  | { outcome: 'expired' }
  | { outcome: 'raced'; userId: string }
  | { outcome: 'reused'; userId: string }
  | { outcome: 'banned'; userId: string }
  | { outcome: 'rotated'; userId: string; user: RotationUser };
