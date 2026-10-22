import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  Max,
  Min,
  validate,
} from 'class-validator';
import { IsInclusiveRangeAfter } from './inclusive-range.validator';

/** Mirrors the numeric bounds on `GetMoviesDto` (rating / duration). */
class NumericRangeStub {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(10)
  ratingMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(10)
  @IsInclusiveRangeAfter('ratingMin')
  ratingMax?: number;
}

/** Mirrors the ISO date window on `GetMoviesDto` (release). */
class DateRangeStub {
  @IsOptional()
  @IsDateString()
  releaseFrom?: string;

  @IsOptional()
  @IsDateString()
  @IsInclusiveRangeAfter('releaseFrom')
  releaseTo?: string;
}

function validatePlain<T extends object>(
  Stub: new () => T,
  plain: Record<string, unknown>,
) {
  return validate(plainToInstance(Stub, plain));
}

describe('IsInclusiveRangeAfter', () => {
  it('accepts a well-formed numeric range', async () => {
    expect(
      await validatePlain(NumericRangeStub, { ratingMin: 4.5, ratingMax: 8 }),
    ).toHaveLength(0);
  });

  it('accepts either bound on its own', async () => {
    expect(
      await validatePlain(NumericRangeStub, { ratingMin: 4.5 }),
    ).toHaveLength(0);
    expect(
      await validatePlain(NumericRangeStub, { ratingMax: 8 }),
    ).toHaveLength(0);
    expect(await validatePlain(NumericRangeStub, {})).toHaveLength(0);
  });

  it('accepts an equal pair (an exact value is a valid range)', async () => {
    expect(
      await validatePlain(NumericRangeStub, { ratingMin: 4.5, ratingMax: 4.5 }),
    ).toHaveLength(0);
  });

  it('rejects an inverted numeric range with a readable message', async () => {
    const errors = await validatePlain(NumericRangeStub, {
      ratingMin: 8,
      ratingMax: 4.5,
    });

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('ratingMax');
    expect(errors[0].constraints).toEqual({
      isInclusiveRangeAfter:
        'ratingMax must be greater than or equal to ratingMin',
    });
  });

  it('stays quiet when the sibling is unparseable so the field error is reported once', async () => {
    const errors = await validatePlain(NumericRangeStub, {
      ratingMin: 'abc',
      ratingMax: 4.5,
    });

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('ratingMin');
    expect(errors[0].constraints).toHaveProperty('isNumber');
  });

  it('compares ISO date bounds chronologically', async () => {
    expect(
      await validatePlain(DateRangeStub, {
        releaseFrom: '2026-09-01',
        releaseTo: '2026-09-30',
      }),
    ).toHaveLength(0);

    const inverted = await validatePlain(DateRangeStub, {
      releaseFrom: '2026-10-01',
      releaseTo: '2026-09-30',
    });

    expect(inverted).toHaveLength(1);
    expect(inverted[0].property).toBe('releaseTo');
  });
});
