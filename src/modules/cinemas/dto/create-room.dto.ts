import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRoomDto {
  @ApiProperty({ description: 'Cinema the room belongs to' })
  @IsUUID()
  cinemaId: string;

  @ApiProperty({ example: 'Screen 1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Phòng 1' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameVi?: string;
}
