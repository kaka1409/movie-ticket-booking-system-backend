import { z } from 'zod';

/** Admin cast-member row: identity + linked-movie usage. */
export const AdminCastMemberResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  imageUrl: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  movieCount: z.number().int(),
});

export type AdminCastMemberResponse = z.infer<
  typeof AdminCastMemberResponseSchema
>;
