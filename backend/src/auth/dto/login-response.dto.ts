import { ApiProperty } from '@nestjs/swagger';

export class AuthUserResponseDto {
  @ApiProperty({
    example: '9a9b6f2e-0c76-4f63-a4b3-2f0f6f2c6b3a',
    format: 'uuid',
  })
  userId!: string;

  @ApiProperty({ example: 'Cliente Exemplo' })
  name!: string;

  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  email!: string;
}

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}
