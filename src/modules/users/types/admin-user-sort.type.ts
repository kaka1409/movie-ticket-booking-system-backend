/**
 * Whitelist for `GET /admin/users?sort=` — each key maps to exactly one
 * `UserOrderByWithRelationInput` in the repository.
 */
export const ADMIN_USER_SORT_FIELDS = [
  'fullname',
  'email',
  'role',
  'status',
  'createdAt',
] as const;

export type AdminUserSortField = (typeof ADMIN_USER_SORT_FIELDS)[number];
