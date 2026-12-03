import { ApiProperty } from '@nestjs/swagger';
import { OrderItemResponseDto } from './order-item-response.dto';

export class OrderResponseDto {
  @ApiProperty({
    example: '17cb4fe3-679b-4373-bf6b-a014e2986032',
    format: 'uuid',
  })
  orderId!: string;

  @ApiProperty({ example: 'PENDING', description: 'Status atual do pedido' })
  status!: string;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  updatedAt!: Date;

  @ApiProperty({
    example: '9a9b6f2e-0c76-4f63-a4b3-2f0f6f2c6b3a',
    format: 'uuid',
  })
  userId!: string;

  @ApiProperty({ type: [OrderItemResponseDto] })
  items!: OrderItemResponseDto[];
}
