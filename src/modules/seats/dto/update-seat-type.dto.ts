import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  CANONICAL_SEAT_TYPE_NAMES,
  type CanonicalSeatTypeName,
} from '../types/canonical-seat-type-names.type';

export class UpdateSeatTypeDto {
  @ApiPropertyOptional({ enum: CANONICAL_SEAT_TYPE_NAMES })
  @IsOptional()
  @IsIn([...CANONICAL_SEAT_TYPE_NAMES])
  name?: CanonicalSeatTypeName;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999999999.99 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999.99)
  basePrice?: number;
}
