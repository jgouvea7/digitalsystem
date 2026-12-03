import { ApiProperty } from '@nestjs/swagger';

export class CreatePaymentDto {
  @ApiProperty({
    example: '17cb4fe3-679b-4373-bf6b-a014e2986032',
    format: 'uuid',
  })
  orderId!: string;
}
