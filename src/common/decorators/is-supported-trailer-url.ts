import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isSupportedTrailerUrl } from '../utils/trailer-url';

/**
 * Allowlists the hosts the frontend can embed (YouTube/Vimeo). Anything else is
 * a 400 at the DTO boundary — the value would otherwise reach an `<iframe src>`
 * unchanged.
 */
export function IsSupportedTrailerUrl(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSupportedTrailerUrl',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown) => isSupportedTrailerUrl(value),
        defaultMessage: () =>
          'trailerUrl must be a YouTube or Vimeo watch/embed link',
      },
    });
  };
}
