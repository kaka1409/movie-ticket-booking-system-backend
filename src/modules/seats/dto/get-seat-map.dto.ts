import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class GetSeatMapDto {
  @ApiProperty({ example: 'uuid', description: 'Showtime id' })
  @IsUUID()
  @IsNotEmpty()
  showtimeId: string;
}
