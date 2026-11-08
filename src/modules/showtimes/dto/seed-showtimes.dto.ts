import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PROGRAM_SLOT_TEMPLATES } from '../utils/showtime-programming.util';

/** `POST /admin/showtimes/seed` — auto-program the rolling schedule. */
export class SeedShowtimesDto {
  @ApiPropertyOptional({
    enum: PROGRAM_SLOT_TEMPLATES.map((template) => template.key),
    default: 'standard',
  })
  @IsOptional()
  @IsIn(PROGRAM_SLOT_TEMPLATES.map((template) => template.key))
  template?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 14, default: 7 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(14)
  horizonDays?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 7,
    default: 3,
    description: 'Days a (room, slot) keeps the same movie before rotating',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  runDays?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  dryRun?: boolean;
}
