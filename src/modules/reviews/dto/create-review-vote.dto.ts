import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ReviewVoteValue } from 'src/generated/prisma/client';

/**
 * Desired end state of the caller's vote. The client never sends a "toggle":
 * an identical retry must land on the same row, which is why the value is
 * explicit and clearing is a DELETE on the vote sub-resource.
 */
export class CreateReviewVoteDto {
  @ApiProperty({
    enum: ReviewVoteValue,
    example: ReviewVoteValue.up,
    description: 'Which side of the review the caller votes for',
  })
  @IsEnum(ReviewVoteValue)
  value: ReviewVoteValue;
}
