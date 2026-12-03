import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Order } from 'src/orders/entities/order.entity';
import { CostumersService } from './costumers.service';
import { Costumer } from './entities/costumer.entity';

jest.mock('bcrypt');

describe('CostumersService', () => {
  const costumerRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  } as unknown as Repository<Costumer>;

  const orderRepository = {
    findOne: jest.fn(),
  } as unknown as Repository<Order>;

  const costumer = {
    userId: 'user-id',
    name: 'Cliente',
    email: 'cliente@example.com',
    password: 'hashed-password',
  } as Costumer;

  let service: CostumersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CostumersService(costumerRepository, orderRepository);
  });

  it('retorna Conflict ao cadastrar e-mail existente', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);

    await expect(
      service.create({
        name: 'Cliente',
        email: costumer.email,
        password: 'Senha123!',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(costumerRepository.save).not.toHaveBeenCalled();
  });

  it('faz hash da senha antes de salvar', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hash-gerado');
    (costumerRepository.create as jest.Mock).mockImplementation((data) => data);
    (costumerRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    const result = await service.create({
      name: 'Cliente',
      email: 'novo@example.com',
      password: 'Senha123!',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('Senha123!', 12);
    expect(costumerRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ password: 'hash-gerado' }),
    );
    expect(result).not.toHaveProperty('password', 'Senha123!');
    expect((result as Costumer).password).toBe('hash-gerado');
  });

  it('lista apenas o cliente informado', async () => {
    await service.findAll('user-id');

    expect(costumerRepository.find).toHaveBeenCalledWith({
      where: { userId: 'user-id' },
    });
  });

  it('retorna NotFound quando o cliente não existe', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('retorna NotFound quando o solicitante não é o dono', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);

    await expect(
      service.findOne(costumer.userId, 'outro-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('retorna Conflict ao remover cliente com pedidos', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);
    (orderRepository.findOne as jest.Mock).mockResolvedValue({
      orderId: 'order-id',
    });

    await expect(
      service.remove(costumer.userId, costumer.userId),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(costumerRepository.delete).not.toHaveBeenCalled();
  });

  it('remove cliente sem pedidos', async () => {
    (costumerRepository.findOne as jest.Mock).mockResolvedValue(costumer);
    (orderRepository.findOne as jest.Mock).mockResolvedValue(null);
    (costumerRepository.delete as jest.Mock).mockResolvedValue({ affected: 1 });

    await service.remove(costumer.userId, costumer.userId);

    expect(costumerRepository.delete).toHaveBeenCalledWith(costumer.userId);
  });
});
