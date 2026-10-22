import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class GetSeatHoldDto {
  @ApiProperty({ format: 'uuid', description: 'Showtime id' })
  @IsUUID()
  @IsNotEmpty()
  showtimeId: string;
}
