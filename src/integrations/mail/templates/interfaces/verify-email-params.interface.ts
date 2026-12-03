/** Inputs for the verify-email template. `name` is nullable — the greeting falls back per locale. */
export interface VerifyEmailParams {
  name: string | null;
  verificationUrl: string;
}
