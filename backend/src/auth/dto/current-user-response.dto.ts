import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from 'src/users/enums/user-role.enum';

export class CurrentUserResponseDto {
  @ApiProperty({
    example: '9a9b6f2e-0c76-4f63-a4b3-2f0f6f2c6b3a',
    format: 'uuid',
  })
  userId!: string;

  @ApiProperty({ example: 'cliente@example.com', format: 'email' })
  email!: string;

  @ApiProperty({ example: UserRole.CUSTOMER, enum: UserRole })
  role!: UserRole;
}
