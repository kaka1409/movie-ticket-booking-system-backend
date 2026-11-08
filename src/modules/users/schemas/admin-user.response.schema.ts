import { z } from 'zod';

/** Admin user row: identity + role/status + booking usage. */
export const AdminUserResponseSchema = z.object({
  id: z.string(),
  fullname: z.string(),
  email: z.string(),
  phone: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  avatarUrl: z.string().nullable(),
  role: z.string(),
  status: z.string(),
  createdAt: z.date(),
  bookingCount: z.number().int(),
});

export type AdminUserResponse = z.infer<typeof AdminUserResponseSchema>;
