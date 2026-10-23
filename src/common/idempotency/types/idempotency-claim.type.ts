export type IdempotencyClaim =
  /** This request owns the key: run the handler, then `complete()` or `release()`. */
  | { kind: 'fresh'; id: string }
  /** A previous run of the same request already answered: replay it verbatim. */
  | { kind: 'replay'; response: unknown };
