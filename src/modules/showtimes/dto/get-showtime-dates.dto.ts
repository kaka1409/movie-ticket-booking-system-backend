import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetShowtimeDatesDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;
}
