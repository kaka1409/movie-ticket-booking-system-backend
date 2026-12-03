/** What MailService.sendEmail accepts — everything but the resolved `from`. */
export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}
