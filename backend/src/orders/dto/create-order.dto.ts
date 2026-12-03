import { ApiProperty } from '@nestjs/swagger';

export class CreateOrderItemDto {
  @ApiProperty({
    example: '0d9f6a0e-5b3a-4f2c-8c2c-1c2d3e4f5a6b',
    format: 'uuid',
  })
  productId!: string;
}

export class CreateOrderDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  items!: CreateOrderItemDto[];
}
