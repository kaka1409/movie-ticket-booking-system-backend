import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { PaymentMethod } from 'src/generated/prisma/client';

export class CreatePaymentIntentDto {
  @ApiProperty({ enum: PaymentMethod, example: 'momo' })
  @IsEnum(PaymentMethod)
  @IsNotEmpty()
  method: PaymentMethod;
}
