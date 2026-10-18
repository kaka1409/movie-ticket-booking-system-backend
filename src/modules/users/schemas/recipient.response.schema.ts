import { z } from 'zod';

/**
 * Transfer-recipient lookup shape — a slimmer public user than
 * {@link UserResponse}: only what the transfer card renders (no phone/dob/role).
 * Renames fullname→name and passes the nullable avatar through.
 */
const RecipientRowSchema = z.object({
  id: z.string(),
  fullname: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
});

export const RecipientResponseSchema = RecipientRowSchema.transform((row) => ({
  id: row.id,
  name: row.fullname,
  email: row.email,
  avatarUrl: row.avatarUrl,
}));

export type RecipientResponse = z.output<typeof RecipientResponseSchema>;
