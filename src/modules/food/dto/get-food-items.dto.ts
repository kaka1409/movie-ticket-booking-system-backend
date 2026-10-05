import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class GetFoodItemsDto {
  @ApiPropertyOptional({
    example: 'popcorn',
    description: 'Food category filter',
  })
  @IsOptional()
  @IsString()
  category?: string;
}
