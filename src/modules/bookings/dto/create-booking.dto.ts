import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_SEATS_PER_BOOKING } from 'src/common/constants/booking';
import { PAYMENT_METHOD_IDS } from 'src/common/constants/payment-methods';

export class ContactDto {
  @ApiProperty({ example: 'Alex Rivers' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'alex@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '0901234567' })
  @IsString()
  @IsNotEmpty()
  phone: string;
}

export class ComboSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  comboId: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;
}

export class FoodSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  foodItemId: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;
}

export class CreateBookingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  showtimeId: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: `1..${MAX_SEATS_PER_BOOKING} seat ids (sweetbox pair = 2 ids); server recomputes all prices`,
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  @ArrayMaxSize(MAX_SEATS_PER_BOOKING)
  seatIds: string[];

  @ApiProperty({ type: ContactDto })
  @ValidateNested()
  @Type(() => ContactDto)
  contact: ContactDto;

  @ApiPropertyOptional({ type: [ComboSelectionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ComboSelectionDto)
  combos?: ComboSelectionDto[];

  @ApiPropertyOptional({ type: [FoodSelectionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FoodSelectionDto)
  foods?: FoodSelectionDto[];

  @ApiProperty({ enum: PAYMENT_METHOD_IDS })
  @IsIn(PAYMENT_METHOD_IDS)
  paymentMethod: string;
}
