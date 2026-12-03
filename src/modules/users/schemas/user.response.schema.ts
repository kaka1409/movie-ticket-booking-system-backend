import { z } from 'zod';

/** Public user shape (auth + GET /user). Owned by users domain; auth imports type-only. dob stays Date (JSON→ISO); strips extras (passwordHash), renames fullname→name. */
const UserResponseRowSchema = z.object({
  id: z.string(),
  fullname: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  dob: z.date().nullable(),
  avatarUrl: z.string().nullable(),
  role: z.string(),
  emailVerifiedAt: z.date().nullable(),
});

export const UserResponseSchema = UserResponseRowSchema.transform((row) => ({
  id: row.id,
  name: row.fullname,
  email: row.email,
  phone: row.phone,
  dob: row.dob,
  avatarUrl: row.avatarUrl,
  role: row.role,
  emailVerified: row.emailVerifiedAt !== null,
}));

export type UserResponse = z.output<typeof UserResponseSchema>;
