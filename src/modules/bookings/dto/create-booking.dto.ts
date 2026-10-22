import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import {
  MAX_COMBOS_PER_BOOKING,
  MAX_FOODS_PER_BOOKING,
  MAX_SEATS_PER_BOOKING,
} from 'src/common/constants/booking';
import { PaymentMethod } from 'src/generated/prisma/client';
import { ComboSelectionDto } from './combo-selection.dto';
import { ContactDto } from './contact.dto';
import { FoodSelectionDto } from './food-selection.dto';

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

  @ApiPropertyOptional({
    type: [ComboSelectionDto],
    maxItems: MAX_COMBOS_PER_BOOKING,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_COMBOS_PER_BOOKING)
  @ValidateNested({ each: true })
  @Type(() => ComboSelectionDto)
  combos?: ComboSelectionDto[];

  @ApiPropertyOptional({
    type: [FoodSelectionDto],
    maxItems: MAX_FOODS_PER_BOOKING,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_FOODS_PER_BOOKING)
  @ValidateNested({ each: true })
  @Type(() => FoodSelectionDto)
  foods?: FoodSelectionDto[];

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}
