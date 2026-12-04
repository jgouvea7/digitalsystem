import { ConfigService } from '@nestjs/config';
import { UserRole } from 'src/users/enums/user-role.enum';
import { JwtStrategy } from './strategies/jwt.strategy';

describe('JwtStrategy', () => {
  const configService = {
    getOrThrow: jest.fn().mockReturnValue('test-secret'),
  } as unknown as ConfigService;

  it('mapeia o payload JWT para o usuário autenticado', () => {
    const strategy = new JwtStrategy(configService);

    expect(
      strategy.validate({
        sub: 'user-id',
        email: 'user@example.com',
        role: UserRole.SELLER,
      }),
    ).toEqual({
      userId: 'user-id',
      email: 'user@example.com',
      role: UserRole.SELLER,
    });
  });

  it('exige o segredo JWT na configuração', () => {
    expect(configService.getOrThrow).toHaveBeenCalledWith('JWT_SECRET');
  });
});
