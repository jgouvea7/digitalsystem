import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCostumerDto {
  @ApiProperty({ example: 'Cliente Exemplo' })
  name!: string;

  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  email!: string;

  @ApiProperty({ example: 'Senha123!', writeOnly: true })
  password!: string;

  @ApiPropertyOptional({ example: '12345678909' })
  document?: string;

  @ApiPropertyOptional({ example: 'CPF', enum: ['CPF', 'CNPJ'] })
  documentType?: string;

  @ApiPropertyOptional({ example: '11999999999' })
  phone?: string;
}
