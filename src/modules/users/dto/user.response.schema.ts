import { z } from 'zod';

/**
 * Public user shape returned by auth (`login`/`refresh`) and `GET /user`.
 *
 * Owned by the users domain (the `User` model lives here); the auth module
 * imports this schema — a type-level import only, no Nest coupling.
 *
 * `dob` stays a `Date` on the way out (Express JSON-serializes it to ISO,
 * exactly as the old hand mapper did) — the schema only strips extraneous
 * keys (notably `passwordHash`) and renames `fullname` → `name`.
 */
const UserResponseRowSchema = z.object({
  id: z.string(),
  fullname: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  dob: z.date().nullable(),
  avatarUrl: z.string().nullable(),
  role: z.string(),
});

export const UserResponseSchema = UserResponseRowSchema.transform((row) => ({
  id: row.id,
  name: row.fullname,
  email: row.email,
  phone: row.phone,
  dob: row.dob,
  avatarUrl: row.avatarUrl,
  role: row.role,
}));

export type UserResponse = z.output<typeof UserResponseSchema>;
