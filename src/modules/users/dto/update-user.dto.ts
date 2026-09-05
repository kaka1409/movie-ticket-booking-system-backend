import { IsOptional, IsString, MinLength, IsDateString } from "class-validator";


export class UpdateUserDto {

  @IsOptional()
  @IsString()
  @MinLength(2)
  fullname?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsDateString()
  dob?: string;
}