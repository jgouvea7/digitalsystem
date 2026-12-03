import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductResponseDto } from 'src/products/dto/product-response.dto';

export class OrderItemResponseDto {
  @ApiProperty({
    example: '3a2b1c0d-9e8f-4a7b-8c6d-5e4f3a2b1c0d',
    format: 'uuid',
  })
  orderItemId!: string;

  @ApiProperty({
    example: '9a9b6f2e-0c76-4f63-a4b3-2f0f6f2c6b3a',
    format: 'uuid',
  })
  orderId!: string;

  @ApiProperty({
    example: '0d9f6a0e-5b3a-4f2c-8c2c-1c2d3e4f5a6b',
    format: 'uuid',
  })
  productId!: string;

  @ApiPropertyOptional({
    example: '128.34',
    description: 'Preço do produto no momento da criação do pedido',
  })
  unitPrice?: string;

  @ApiProperty({ type: ProductResponseDto })
  product!: ProductResponseDto;
}
