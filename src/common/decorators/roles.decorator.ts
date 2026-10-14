import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Restrict route to roles (e.g. @Roles('ADMIN')). Auth guard must run first so req.user exists. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
