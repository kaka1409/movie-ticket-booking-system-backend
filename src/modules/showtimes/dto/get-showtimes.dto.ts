import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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

  @ApiPropertyOptional({
    example: 'e4b6c3a1-234e-4b28-bf3a-96942ffb3820',
    description: 'Filter by specific cinema UUID',
  })
  @IsOptional()
  @IsUUID()
  cinemaId?: string;
}
