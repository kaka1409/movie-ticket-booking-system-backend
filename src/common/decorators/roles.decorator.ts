import { SetMetadata } from '@nestjs/common';

/** Metadata key read by RolesGuard. */
export const ROLES_KEY = 'roles';

/**
 * Restricts a route to the listed user roles (e.g. `@Roles('ADMIN')`).
 * Requires a global auth guard to run first so `req.user` is populated.
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
