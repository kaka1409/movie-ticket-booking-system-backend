import { z } from 'zod';
import { ContactMessageStatus } from 'src/generated/prisma/client';

/** Contact message row as the admin surface returns it (submitter PII included — admin-only). */
export const ContactMessageResponseSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  subject: z.string(),
  message: z.string(),
  status: z.enum(ContactMessageStatus),
  userId: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type ContactMessageResponse = z.infer<
  typeof ContactMessageResponseSchema
>;
