/** Inputs for the contact-notification template (the admin inbox notice). */
export interface ContactNotificationParams {
  /** Sender display name — nullable, the template has no greeting fallback need. */
  name: string | null;
  email: string;
  subject: string;
  message: string;
  /** Submission instant; rendered as a UTC timestamp when present. */
  submittedAt?: Date;
}
