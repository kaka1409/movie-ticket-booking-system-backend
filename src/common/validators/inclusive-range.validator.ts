import {
  ValidateBy,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';

/**
 * Compares a lower bound against an upper bound.
 *
 * ISO date strings (`YYYY-MM-DD`) compare lexicographically in chronological
 * order, so string pairs are compared as-is; every other input is coerced to a
 * number (the DTOs already `@Type(() => Number)` their numeric bounds).
 * Unparseable input passes — the field-level validator owns that error.
 */
function isWithinInclusiveRange(lower: unknown, upper: unknown): boolean {
  if (typeof lower === 'string' && typeof upper === 'string') {
    if (Number.isNaN(Date.parse(lower)) || Number.isNaN(Date.parse(upper)))
      return true;
    return lower <= upper;
  }

  const lowerNumber = Number(lower);
  const upperNumber = Number(upper);
  if (Number.isNaN(lowerNumber) || Number.isNaN(upperNumber)) return true;

  return lowerNumber <= upperNumber;
}

/**
 * Cross-field bound guard: the decorated property must be greater than or equal
 * to the sibling property named by `lowerField`.
 *
 * Shared by every range filter on `GetMoviesDto` — `ratingMin`/`ratingMax`,
 * `durationMin`/`durationMax`, `releaseFrom`/`releaseTo`.
 *
 * Absence passes on purpose: `@IsOptional` owns a missing bound, so
 * `?ratingMax=9` on its own is valid.
 */
export function IsInclusiveRangeAfter(
  lowerField: string,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isInclusiveRangeAfter',
      constraints: [lowerField],
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const [lower] = args.constraints as [string];
          const lowerValue = (args.object as Record<string, unknown>)[lower];

          if (lowerValue === undefined || lowerValue === null) return true;
          if (value === undefined || value === null) return true;

          return isWithinInclusiveRange(lowerValue, value);
        },
        defaultMessage(args: ValidationArguments): string {
          const [lower] = args.constraints as [string];
          return `${args.property} must be greater than or equal to ${lower}`;
        },
      },
    },
    validationOptions,
  );
}
