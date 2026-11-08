import { IsDateString, IsNotEmpty, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** `YYYY-MM-DD` wall-clock date shared by the schedule read endpoints. */
export class ScheduleDateDto {
  @ApiProperty({ example: '2026-11-20' })
  @IsDateString({ strict: true })
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;
}
