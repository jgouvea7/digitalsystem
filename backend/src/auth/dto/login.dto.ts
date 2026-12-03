import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  email!: string;

  @ApiProperty({ example: 'Senha123!', writeOnly: true })
  password!: string;
}
