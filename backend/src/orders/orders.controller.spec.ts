import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

describe('OrdersController', () => {
  const ordersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const user = { userId: 'user-id' } as AuthenticatedUser;
  const createDto = {
    items: [{ productId: 'product-id', quantity: 2 }],
  } as CreateOrderDto;
  const updateDto = {
    items: [{ productId: 'product-id', quantity: 1 }],
  } as UpdateOrderDto;

  let controller: OrdersController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [{ provide: OrdersService, useValue: ordersService }],
    }).compile();

    controller = module.get<OrdersController>(OrdersController);
  });

  it('delega a criação usando o usuário autenticado', async () => {
    ordersService.create.mockResolvedValue({ orderId: 'order-id' });

    await expect(controller.create(user, createDto)).resolves.toEqual({
      orderId: 'order-id',
    });
    expect(ordersService.create).toHaveBeenCalledWith('user-id', createDto);
  });

  it('delega a listagem usando o usuário autenticado', async () => {
    ordersService.findAll.mockResolvedValue([]);

    await expect(controller.findAll(user)).resolves.toEqual([]);
    expect(ordersService.findAll).toHaveBeenCalledWith('user-id');
  });

  it('delega a busca por id usando o usuário autenticado', async () => {
    ordersService.findOne.mockResolvedValue({ orderId: 'order-id' });

    await expect(controller.findOne(user, 'order-id')).resolves.toEqual({
      orderId: 'order-id',
    });
    expect(ordersService.findOne).toHaveBeenCalledWith('order-id', 'user-id');
  });

  it('delega a atualização usando o usuário autenticado', async () => {
    ordersService.update.mockResolvedValue({ orderId: 'order-id' });

    await expect(
      controller.update(user, 'order-id', updateDto),
    ).resolves.toEqual({
      orderId: 'order-id',
    });
    expect(ordersService.update).toHaveBeenCalledWith(
      'order-id',
      'user-id',
      updateDto,
    );
  });

  it('delega a remoção usando o usuário autenticado', async () => {
    ordersService.remove.mockResolvedValue({ deleted: true });

    await expect(controller.remove(user, 'order-id')).resolves.toEqual({
      deleted: true,
    });
    expect(ordersService.remove).toHaveBeenCalledWith('order-id', 'user-id');
  });
});
