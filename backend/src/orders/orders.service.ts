import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Payment } from 'src/payments/entities/payment.entity';
import { Product } from 'src/products/entities/product.entity';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Costumer)
    private readonly costumerRepository: Repository<Costumer>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly dataSource: DataSource,
  ) {}

  async create(userId: string, createOrderDto: CreateOrderDto) {
    const costumer = await this.costumerRepository.findOne({
      where: { userId },
    });

    if (!costumer) {
      throw new NotFoundException('Costumer não encontrado');
    }

    const products = await this.findProducts(createOrderDto.items);

    const order = this.orderRepository.create({
      status: 'PENDING',
      userId: costumer.userId,
      items: products.map((product) =>
        this.orderItemRepository.create({
          productId: product.productId,
          unitPrice: product.price,
        }),
      ),
    });

    return this.orderRepository.save(order);
  }

  findAll(userId: string) {
    return this.orderRepository.find({
      where: { userId },
      relations: { items: true },
    });
  }

  async findOne(id: string, userId?: string) {
    const order = await this.orderRepository.findOne({
      where: { orderId: id },
      relations: { items: true },
    });

    if (!order || (userId && order.userId !== userId)) {
      throw new NotFoundException('Pedido não encontrado');
    }

    return order;
  }

  async update(id: string, userId: string, updateOrderDto: UpdateOrderDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockOrder(manager, id);

      const order = await manager.findOne(Order, {
        where: { orderId: id },
        relations: { items: true },
      });

      if (!order || order.userId !== userId) {
        throw new NotFoundException('Pedido não encontrado');
      }

      await this.assertOrderEditable(order.orderId, manager);

      if (updateOrderDto.items) {
        const products = await this.findProducts(updateOrderDto.items, manager);

        if (order.items.length > 0) {
          await manager.remove(order.items);
        }

        order.items = products.map((product) =>
          manager.create(OrderItem, {
            productId: product.productId,
            unitPrice: product.price,
          }),
        );
      }

      return manager.save(order);
    });
  }

  async updateStatus(id: string, status: string) {
    const result = await this.orderRepository.update(
      { orderId: id },
      { status },
    );

    if (!result.affected) {
      throw new NotFoundException('Pedido não encontrado');
    }
  }

  async remove(id: string, userId: string) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockOrder(manager, id);

      const order = await manager.findOne(Order, {
        where: { orderId: id },
      });

      if (!order || order.userId !== userId) {
        throw new NotFoundException('Pedido não encontrado');
      }

      const payment = await manager.findOne(Payment, {
        where: { orderId: order.orderId },
      });

      if (payment) {
        throw new ConflictException(
          'Pedido possui pagamento e não pode ser removido',
        );
      }

      await manager.delete(OrderItem, { orderId: order.orderId });

      return manager.delete(Order, order.orderId);
    });
  }

  private async assertOrderEditable(orderId: string, manager?: EntityManager) {
    const paymentRepository = manager
      ? manager.getRepository(Payment)
      : this.paymentRepository;

    const payment = await paymentRepository.findOne({
      where: { orderId },
    });

    if (!payment) {
      return;
    }

    if (
      ['CREATING', 'UNKNOWN', 'PROCESSING', 'SUCCESS', 'REFUNDED'].includes(
        payment.status,
      )
    ) {
      throw new ConflictException(
        'Pedido possui pagamento em andamento ou concluído',
      );
    }
  }

  private async findProducts(
    items: CreateOrderItemDto[],
    manager?: EntityManager,
  ) {
    if (!items || items.length === 0) {
      throw new BadRequestException('Pedido precisa de ao menos um item');
    }

    const productRepository = manager
      ? manager.getRepository(Product)
      : this.productRepository;

    const productIds = [...new Set(items.map((item) => item.productId))];

    const products = await productRepository.findBy({
      productId: In(productIds),
    });

    if (products.length !== productIds.length) {
      throw new NotFoundException('Produto não encontrado');
    }

    return products;
  }

  private async lockOrder(manager: EntityManager, orderId: string) {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      orderId,
    ]);
  }
}
