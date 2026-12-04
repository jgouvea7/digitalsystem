import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../enums/user-role.enum';

export class UserResponseDto {
  @ApiProperty({
    example: '9a9b6f2e-0c76-4f63-a4b3-2f0f6f2c6b3a',
    format: 'uuid',
  })
  userId!: string;

  @ApiProperty({ example: 'Cliente Exemplo' })
  name!: string;

  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  email!: string;

  @ApiProperty({ example: UserRole.CUSTOMER, enum: UserRole })
  role!: UserRole;

  @ApiPropertyOptional({ example: '12345678909' })
  document?: string;

  @ApiPropertyOptional({ example: 'CPF', enum: ['CPF', 'CNPJ'] })
  documentType?: string;

  @ApiPropertyOptional({ example: '11999999999' })
  phone?: string;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  createdAt!: Date;
}
