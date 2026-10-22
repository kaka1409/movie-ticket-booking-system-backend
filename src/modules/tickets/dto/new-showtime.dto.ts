import { IsUUID } from 'class-validator';

export class NewShowtimeDto {
  @IsUUID()
  showtimeId: string;
}
