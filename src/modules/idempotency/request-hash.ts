import * as crypto from 'crypto';

/** Key-sorted deep copy, so two equivalent requests hash to the same digest. */
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value instanceof Date) return value.toISOString();
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    return Object.keys(source)
      .sort()
      .reduce<Record<string, unknown>>((sorted, key) => {
        sorted[key] = canonicalize(source[key]);
        return sorted;
      }, {});
  }
  return value;
}

/**
 * A retried request must hash the same even if the client serialised its JSON
 * in another key order, so the body is canonicalised before hashing. Route
 * params are part of the digest: the same key on another booking is a bug, not
 * a replay.
 */
export function hashRequest(input: {
  params: unknown;
  query: unknown;
  body: unknown;
}): string {
  const canonical = JSON.stringify(canonicalize(input));
  return crypto.createHash('sha256').update(canonical).digest('hex');
}
