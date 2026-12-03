import { ApiProperty } from '@nestjs/swagger';

export class ProductResponseDto {
  @ApiProperty({
    example: '0d9f6a0e-5b3a-4f2c-8c2c-1c2d3e4f5a6b',
    format: 'uuid',
  })
  productId!: string;

  @ApiProperty({ example: 'E-book como programar' })
  name!: string;

  @ApiProperty({
    example: '128.34',
    description: 'Preço com duas casas decimais',
  })
  price!: string;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  createdAt!: Date;
}
