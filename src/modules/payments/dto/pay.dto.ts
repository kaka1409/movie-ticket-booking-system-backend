import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { PaymentMethod } from 'src/generated/prisma/client';

export class PayDto {
  @ApiProperty({ enum: PaymentMethod, example: 'vnpay' })
  @IsEnum(PaymentMethod)
  @IsNotEmpty()
  method: PaymentMethod;
}
