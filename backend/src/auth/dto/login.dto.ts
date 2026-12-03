import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Senha123!', writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;
}
