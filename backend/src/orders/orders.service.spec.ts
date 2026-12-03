import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Payment } from 'src/payments/entities/payment.entity';
import { Product } from 'src/products/entities/product.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  const orderRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };

  const orderItemRepository = {
    create: jest.fn(),
  };

  const costumerRepository = {
    findOne: jest.fn(),
  };

  const productRepository = {
    findBy: jest.fn(),
  };

  const paymentRepository = {
    findOne: jest.fn(),
  };

  const manager = {
    query: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    remove: jest.fn(),
    getRepository: jest.fn(),
  };

  const dataSource = {
    transaction: jest.fn(),
  };

  const costumer = {
    userId: 'user-id',
    name: 'Cliente',
  } as Costumer;

  const product = {
    productId: 'product-id',
    name: 'Produto',
    price: '12.34',
  } as Product;

  const order = {
    orderId: 'order-id',
    userId: costumer.userId,
    status: 'PENDING',
    items: [],
  } as unknown as Order;

  let service: OrdersService;

  beforeEach(() => {
    jest.resetAllMocks();

    dataSource.transaction.mockImplementation(
      async (callback: (entityManager: EntityManager) => unknown) => {
        return callback(manager as unknown as EntityManager);
      },
    );

    manager.create.mockImplementation((_entity, data) => data);
    manager.save.mockImplementation(async (data) => data);
    manager.delete.mockResolvedValue({ affected: 1 });
    manager.update.mockResolvedValue({ affected: 1 });
    manager.query.mockResolvedValue([]);
    manager.getRepository.mockImplementation((entity) => {
      return entity === Payment ? paymentRepository : productRepository;
    });

    service = new OrdersService(
      orderRepository as unknown as Repository<Order>,
      orderItemRepository as unknown as Repository<OrderItem>,
      costumerRepository as unknown as Repository<Costumer>,
      productRepository as unknown as Repository<Product>,
      paymentRepository as unknown as Repository<Payment>,
      dataSource as unknown as DataSource,
    );
  });

  describe('create', () => {
    it('retorna NotFound quando o cliente não existe', async () => {
      costumerRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create('user-id', {
          items: [{ productId: product.productId }],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna BadRequest quando não há itens', async () => {
      costumerRepository.findOne.mockResolvedValue(costumer);

      await expect(
        service.create('user-id', { items: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna NotFound quando algum produto não existe', async () => {
      costumerRepository.findOne.mockResolvedValue(costumer);
      productRepository.findBy.mockResolvedValue([]);

      await expect(
        service.create('user-id', {
          items: [{ productId: product.productId }],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('cria pedido com snapshot do preço', async () => {
      costumerRepository.findOne.mockResolvedValue(costumer);
      productRepository.findBy.mockResolvedValue([product]);
      orderRepository.create.mockImplementation((data) => data);
      orderItemRepository.create.mockImplementation((data) => data);
      orderRepository.save.mockImplementation(async (data) => data);

      const result = await service.create('user-id', {
        items: [{ productId: product.productId }],
      });

      expect(result.status).toBe('PENDING');
      expect(result.userId).toBe(costumer.userId);
      expect(result.items).toEqual([
        { productId: product.productId, unitPrice: product.price },
      ]);
    });
  });

  it('lista pedidos do usuário', async () => {
    await service.findAll('user-id');

    expect(orderRepository.find).toHaveBeenCalledWith({
      where: { userId: 'user-id' },
      relations: { items: true },
    });
  });

  it('retorna NotFound para pedido inexistente ou de outro usuário', async () => {
    orderRepository.findOne.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    orderRepository.findOne.mockResolvedValue({
      ...order,
      userId: 'outro',
    } as Order);
    await expect(
      service.findOne(order.orderId, 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('update', () => {
    it('retorna NotFound quando o pedido não pertence ao usuário', async () => {
      manager.findOne.mockResolvedValue({ ...order, userId: 'outro' });

      await expect(
        service.update(order.orderId, 'user-id', {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna Conflict quando há pagamento bloqueante', async () => {
      manager.findOne.mockResolvedValue({ ...order, items: [] });
      paymentRepository.findOne.mockResolvedValue({ status: 'SUCCESS' });

      await expect(
        service.update(order.orderId, 'user-id', {}),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('permite atualizar quando o pagamento está EXPIRED', async () => {
      const existingItem = { orderItemId: 'item-id' } as OrderItem;
      manager.findOne.mockResolvedValue({ ...order, items: [existingItem] });
      paymentRepository.findOne.mockResolvedValue({ status: 'EXPIRED' });
      productRepository.findBy.mockResolvedValue([product]);
      manager.save.mockImplementation(async (data) => data);

      const result = await service.update(order.orderId, 'user-id', {
        items: [{ productId: product.productId }],
      });

      expect(manager.remove).toHaveBeenCalledWith([existingItem]);
      expect(result.items).toEqual([
        { productId: product.productId, unitPrice: product.price },
      ]);
    });

    it('retorna BadRequest ao atualizar sem itens', async () => {
      manager.findOne.mockResolvedValue({ ...order, items: [] });
      paymentRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(order.orderId, 'user-id', { items: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('remove', () => {
    it('retorna NotFound quando o pedido não existe ou é de outro usuário', async () => {
      manager.findOne.mockResolvedValueOnce(null);
      await expect(
        service.remove(order.orderId, 'user-id'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna Conflict quando o pedido possui pagamento', async () => {
      manager.findOne
        .mockResolvedValueOnce(order)
        .mockResolvedValueOnce({ paymentId: 'payment-id' });

      await expect(
        service.remove(order.orderId, 'user-id'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('remove itens e pedido sem pagamentos', async () => {
      manager.findOne.mockResolvedValueOnce(order).mockResolvedValueOnce(null);

      await service.remove(order.orderId, 'user-id');

      expect(manager.delete).toHaveBeenNthCalledWith(1, OrderItem, {
        orderId: order.orderId,
      });
      expect(manager.delete).toHaveBeenNthCalledWith(2, Order, order.orderId);
    });
  });

  it('updateStatus retorna NotFound quando nenhum pedido é afetado', async () => {
    orderRepository.update.mockResolvedValue({ affected: 0 });

    await expect(
      service.updateStatus(order.orderId, 'SUCCESS'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updateStatus atualiza o pedido existente', async () => {
    orderRepository.update.mockResolvedValue({ affected: 1 });

    await expect(
      service.updateStatus(order.orderId, 'SUCCESS'),
    ).resolves.toBeUndefined();
    expect(orderRepository.update).toHaveBeenCalledWith(
      { orderId: order.orderId },
      { status: 'SUCCESS' },
    );
  });
});
