import {
  IsDateString,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateShowtimeDto {
  @ApiProperty({ example: 'avatar-the-way-of-water' })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @ApiProperty({ description: 'Room the showtime plays in' })
  @IsUUID()
  roomId: string;

  @ApiProperty({ description: 'Active Format id' })
  @IsUUID()
  formatId: string;

  @ApiProperty({
    example: '2026-09-30',
    description: 'YYYY-MM-DD (cinema wall clock)',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  /** Wall clock `HH:mm`; `endTime` is derived (duration + 15 min cleaning buffer). */
  @ApiProperty({ example: '09:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;
}
