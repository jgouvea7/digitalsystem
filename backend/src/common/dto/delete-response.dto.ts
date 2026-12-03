import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DeleteResponseDto {
  @ApiProperty({
    example: [],
    description: 'Resultado bruto do banco de dados',
  })
  raw!: unknown[];

  @ApiPropertyOptional({
    example: 1,
    description: 'Quantidade de registros removidos',
  })
  affected?: number;
}
