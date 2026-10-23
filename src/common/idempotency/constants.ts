/** Client header carrying the retry key (`crypto.randomUUID()` on the FE). */
export const IDEMPOTENCY_HEADER = 'idempotency-key';

/** How long a finished result stays replayable. */
export const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;

/**
 * A key held in `in_progress` longer than this belongs to a request that died
 * (crash, timeout). It may be taken over so a key never locks a user out.
 */
export const IDEMPOTENCY_STALE_SECONDS = 30;

/** Printable ASCII, 8–255 chars: long enough to be unique, no header injection. */
export const IDEMPOTENCY_KEY_PATTERN = /^[\x21-\x7E]{8,255}$/;
