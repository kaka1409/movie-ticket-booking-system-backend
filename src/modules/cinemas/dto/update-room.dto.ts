import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Rename or move the room to another cinema (both always permitted — the
 * room's history, seats and configs travel with it). */
export class UpdateRoomDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ nullable: true, example: 'Phòng 1' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameVi?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cinemaId?: string;
}
