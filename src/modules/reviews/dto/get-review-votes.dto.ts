import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetReviewVotesDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Movie whose reviews the caller has voted on',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;
}
