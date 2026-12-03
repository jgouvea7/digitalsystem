import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { AuthService } from './auth.service';

jest.mock('bcrypt');

describe('AuthService', () => {
  const costumerRepository = {
    findOne: jest.fn(),
  } as unknown as Repository<Costumer>;

  const jwtService = {
    signAsync: jest.fn(),
  } as unknown as JwtService;

  const costumer = {
    userId: 'user-id',
    name: 'Cliente',
    email: 'cliente@example.com',
    password: 'hashed-password',
  } as Costumer;

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(costumerRepository, jwtService);
  });

  it('retorna BadRequest quando e-mail ou senha estão ausentes', async () => {
    await expect(
      service.login({ email: '', password: '123' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.login({ email: 'a@b.com', password: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(costumerRepository.findOne).not.toHaveBeenCalled();
  });

  it('retorna Unauthorized quando o cliente não existe', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(
      service.login({ email: 'a@b.com', password: '123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('retorna Unauthorized quando a senha não confere', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.login({ email: costumer.email, password: 'errada' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('retorna token e dados públicos do cliente no sucesso', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwtService.signAsync as jest.Mock).mockResolvedValue('jwt-token');

    await expect(
      service.login({ email: costumer.email, password: 'Senha123!' }),
    ).resolves.toEqual({
      accessToken: 'jwt-token',
      user: {
        userId: costumer.userId,
        name: costumer.name,
        email: costumer.email,
      },
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: costumer.userId,
      email: costumer.email,
    });
  });
});
