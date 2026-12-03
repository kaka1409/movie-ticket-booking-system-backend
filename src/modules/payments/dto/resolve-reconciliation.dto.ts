import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Operator resolution note — what was done to settle the obligation. */
export class ResolveReconciliationDto {
  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Free-text note recorded on the resolved row (audit)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
