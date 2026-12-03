import { ApiProperty } from '@nestjs/swagger';

export class CreateProductDto {
  @ApiProperty({ example: 'Camiseta' })
  name!: string;

  @ApiProperty({ example: 12.34, description: 'Preço do produto' })
  price!: number;
}
