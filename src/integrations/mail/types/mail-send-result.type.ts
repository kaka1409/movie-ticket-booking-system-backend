/**
 * A transport never throws for an expected failure: a provider refusal, a
 * timeout or a network error all come back as `{ success: false }` so the
 * caller (outbox worker, auth flow) decides retry policy from the result.
 */
export type MailSendResult =
  | { success: true; providerMessageId?: string }
  | { success: false; error: string };
