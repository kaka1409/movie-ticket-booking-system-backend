/** A fully rendered email for one locale: subject + both body variants. */
export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}
