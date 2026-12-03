import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty({
    example: '0d9f6a0e-5b3a-4f2c-8c2c-1c2d3e4f5a6b',
    format: 'uuid',
  })
  @IsUUID()
  productId!: string;
}

export class CreateOrderDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  items!: CreateOrderItemDto[];
}
