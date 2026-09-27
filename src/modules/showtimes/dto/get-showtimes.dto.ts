import { IsDateString, IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetShowtimesDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @ApiProperty({
    example: '2026-09-30',
    description: 'Showtime date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;
}
