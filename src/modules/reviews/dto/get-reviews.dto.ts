import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ReviewQueryDto } from './review-query.dto';

export { REVIEW_SORT_OPTIONS } from './review-query.dto';
export type { ReviewSort } from './review-query.dto';

export class GetReviewsDto extends ReviewQueryDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug identifier of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;
}
