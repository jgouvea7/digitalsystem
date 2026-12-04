import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { UserRole } from 'src/users/enums/user-role.enum';
import { AuthService } from './auth.service';

jest.mock('bcrypt');

describe('AuthService', () => {
  const userRepository = {
    findOne: jest.fn(),
  } as unknown as Repository<User>;

  const jwtService = {
    signAsync: jest.fn(),
  } as unknown as JwtService;

  const user = {
    userId: 'user-id',
    name: 'Cliente',
    email: 'cliente@example.com',
    password: 'hashed-password',
    role: UserRole.CUSTOMER,
  } as User;

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(userRepository, jwtService);
  });

  it('retorna BadRequest quando e-mail ou senha estão ausentes', async () => {
    await expect(
      service.login({ email: '', password: '123' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.login({ email: 'a@b.com', password: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(userRepository.findOne).not.toHaveBeenCalled();
  });

  it('retorna Unauthorized quando o cliente não existe', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(
      service.login({ email: 'a@b.com', password: '123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('retorna Unauthorized quando a senha não confere', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.login({ email: user.email, password: 'errada' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('retorna token e dados públicos do cliente no sucesso', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwtService.signAsync as jest.Mock).mockResolvedValue('jwt-token');

    await expect(
      service.login({ email: user.email, password: 'Senha123!' }),
    ).resolves.toEqual({
      accessToken: 'jwt-token',
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.userId,
      email: user.email,
      role: user.role,
    });
  });
});
