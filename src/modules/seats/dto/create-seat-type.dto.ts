import { Type } from 'class-transformer';
import { IsIn, IsNumber, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  CANONICAL_SEAT_TYPE_NAMES,
  type CanonicalSeatTypeName,
} from '../types/canonical-seat-type-names.type';

export class CreateSeatTypeDto {
  @ApiProperty({ enum: CANONICAL_SEAT_TYPE_NAMES })
  @IsIn([...CANONICAL_SEAT_TYPE_NAMES])
  name: CanonicalSeatTypeName;

  @ApiProperty({ minimum: 0, maximum: 9999999999.99 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999.99)
  basePrice: number;
}
