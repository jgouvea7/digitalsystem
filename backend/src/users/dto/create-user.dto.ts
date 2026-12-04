import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../enums/user-role.enum';

export class CreateUserDto {
  @ApiProperty({ example: 'Cliente Exemplo' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Senha123!', writeOnly: true })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({
    example: UserRole.CUSTOMER,
    enum: UserRole,
    description: 'CUSTOMER compra; SELLER publica produtos e também compra',
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ example: '12345678909' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  document?: string;

  @ApiPropertyOptional({ example: 'CPF', enum: ['CPF', 'CNPJ'] })
  @IsOptional()
  @IsEnum(['CPF', 'CNPJ'])
  documentType?: string;

  @ApiPropertyOptional({ example: '11999999999' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}
