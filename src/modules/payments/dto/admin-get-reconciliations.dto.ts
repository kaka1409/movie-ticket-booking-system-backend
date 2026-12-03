import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SettlementReconciliationStatus } from 'src/generated/prisma/client';

/** Admin reconciliation queue query — oldest obligations first by default. */
export class AdminGetReconciliationsDto {
  @ApiPropertyOptional({ enum: SettlementReconciliationStatus })
  @IsOptional()
  @IsEnum(SettlementReconciliationStatus)
  status?: SettlementReconciliationStatus;

  @ApiPropertyOptional({ minimum: 1, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
