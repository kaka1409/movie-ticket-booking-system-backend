/** Inputs for the reset-password template. `name` is nullable — the greeting falls back per locale. */
export interface ResetPasswordParams {
  name: string | null;
  resetUrl: string;
}
