import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Google Sign-In ID-token verification (GIS credential flow). `jose` was
 * chosen over jsonwebtoken+jwks-rsa: `createRemoteJWKSet` caches Google's
 * rotating keys and refreshes them on unknown `kid`, and the API surface is
 * a single `jwtVerify` — no manual PEM/JWK plumbing.
 *
 * Signature, `iss`, `aud` and `exp` are all enforced inside `jwtVerify`;
 * this module only maps the result onto the claims the auth flow needs.
 */

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

/** Both spellings appear in the wild depending on the token issuer endpoint. */
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  jwks ??= createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));
  return jwks;
}

export interface GoogleIdentity {
  /** Google account subject — the stable per-account id stored as `user.google_sub`. */
  sub: string;
  email: string;
  /** `email_verified` claim — must be exactly `true`, not truthy. */
  emailVerified: boolean;
  /** Display name claim, may be absent. */
  name?: string;
}

/**
 * Verify a GIS `credential` JWT against Google's JWKS. Throws a `jose`
 * error (JWTExpired, JWSSignatureVerificationFailed, JWTClaimValidationFailed,
 * JWTInvalid, …) on any failure — callers translate that into a 401.
 */
export async function verifyGoogleIdToken(
  credential: string,
  allowedAudiences: string[],
): Promise<GoogleIdentity> {
  const { payload } = await jwtVerify(credential, getJwks(), {
    issuer: GOOGLE_ISSUERS,
    audience: allowedAudiences,
  });

  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Google ID token is missing sub');
  }
  if (typeof payload.email !== 'string' || !payload.email) {
    throw new Error('Google ID token is missing email');
  }

  return {
    sub: payload.sub,
    // user.email is stored and matched lowercase (DTOs @Transform the same
    // way); Google returns the mailbox as registered, often mixed-case.
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}
