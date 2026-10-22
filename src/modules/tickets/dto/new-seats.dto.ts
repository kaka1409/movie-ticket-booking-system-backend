import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class NewSeatsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  seatIds: string[];
}
