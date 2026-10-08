import { SetMetadata } from '@nestjs/common';

/** Metadata key read by GlobalAuthGuard to skip JWT enforcement. */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route/controller as public — the global auth guard (APP_GUARD)
 * skips JWT validation for it. Everything else requires a Bearer token by
 * default (deny-by-default).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
