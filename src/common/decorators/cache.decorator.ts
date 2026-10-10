import { SetMetadata } from '@nestjs/common';

export const CACHE_TTL_KEY = 'cache_ttl';
export const CACHE_KEY_PREFIX = 'cache_key_prefix';

export const Cache =
  (ttl: number = 300, keyPrefix?: string) =>
  (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ) => {
    SetMetadata(CACHE_TTL_KEY, ttl)(target, propertyKey, descriptor);
    SetMetadata(
      CACHE_KEY_PREFIX,
      keyPrefix ?? `${target.constructor.name}:${String(propertyKey)}`,
    )(target, propertyKey, descriptor);
    return descriptor;
  };
