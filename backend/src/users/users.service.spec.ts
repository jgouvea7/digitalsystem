import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Order } from 'src/orders/entities/order.entity';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserRole } from './enums/user-role.enum';

jest.mock('bcrypt');

describe('UsersService', () => {
  const userRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  } as unknown as Repository<User>;

  const orderRepository = {
    findOne: jest.fn(),
  } as unknown as Repository<Order>;

  const user = {
    userId: 'user-id',
    name: 'Cliente',
    email: 'cliente@example.com',
    password: 'hashed-password',
    role: UserRole.CUSTOMER,
  } as User;

  let service: UsersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UsersService(userRepository, orderRepository);
  });

  it('retorna Conflict ao cadastrar e-mail existente', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);

    await expect(
      service.create({
        name: 'Cliente',
        email: user.email,
        password: 'Senha123!',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('faz hash da senha antes de salvar', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hash-gerado');
    (userRepository.create as jest.Mock).mockImplementation((data) => data);
    (userRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    const result = await service.create({
      name: 'Cliente',
      email: 'novo@example.com',
      password: 'Senha123!',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('Senha123!', 12);
    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        password: 'hash-gerado',
        role: UserRole.CUSTOMER,
      }),
    );
    expect(result).not.toHaveProperty('password', 'Senha123!');
    expect((result as User).password).toBe('hash-gerado');
  });

  it('permite cadastrar usuário como seller', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hash-gerado');
    (userRepository.create as jest.Mock).mockImplementation((data) => data);
    (userRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    await service.create({
      name: 'Vendedor',
      email: 'vendedor@example.com',
      password: 'Senha123!',
      role: UserRole.SELLER,
    });

    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: UserRole.SELLER }),
    );
  });

  it('lista apenas o cliente informado', async () => {
    await service.findAll('user-id');

    expect(userRepository.find).toHaveBeenCalledWith({
      where: { userId: 'user-id' },
    });
  });

  it('retorna NotFound quando o cliente não existe', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('retorna NotFound quando o solicitante não é o dono', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);

    await expect(
      service.findOne(user.userId, 'outro-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('retorna Conflict ao remover cliente com pedidos', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);
    (orderRepository.findOne as jest.Mock).mockResolvedValue({
      orderId: 'order-id',
    });

    await expect(
      service.remove(user.userId, user.userId),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userRepository.delete).not.toHaveBeenCalled();
  });

  it('remove cliente sem pedidos', async () => {
    (userRepository.findOne as jest.Mock).mockResolvedValue(user);
    (orderRepository.findOne as jest.Mock).mockResolvedValue(null);
    (userRepository.delete as jest.Mock).mockResolvedValue({ affected: 1 });

    await service.remove(user.userId, user.userId);

    expect(userRepository.delete).toHaveBeenCalledWith(user.userId);
  });
});
