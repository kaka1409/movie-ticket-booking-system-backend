import { IsDateString, IsNotEmpty, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** `GET /admin/showtimes/schedule/summary?from=&to=` — per-day slot counts. */
export class ScheduleSummaryDto {
  @ApiProperty({ example: '2026-11-20' })
  @IsDateString({ strict: true })
  @IsNotEmpty()
  @Matches(DATE_PATTERN)
  from: string;

  @ApiProperty({ example: '2026-11-27' })
  @IsDateString({ strict: true })
  @IsNotEmpty()
  @Matches(DATE_PATTERN)
  to: string;
}
