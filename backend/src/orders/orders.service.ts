import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Product } from 'src/products/entities/product.entity';
import { In, Repository } from 'typeorm';
import { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orderRepository: Repository<Order>,
    @InjectRepository(OrderItem) private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Costumer) private readonly costumerRepository: Repository<Costumer>,
    @InjectRepository(Product) private readonly productRepository: Repository<Product>,
  ) {}

  async create(userId: string, createOrderDto: CreateOrderDto) {
    const costumer = await this.costumerRepository.findOne({
      where: { userId }
    })

    if(!costumer) {
      throw new NotFoundException("Costumer não encontrado")
    }

    const products = await this.findProducts(createOrderDto.items)

    const order = this.orderRepository.create({
      status: "PENDING",
      userId: costumer.userId,
      items: products.map((product) => this.orderItemRepository.create({
        productId: product.productId,
      })),
    })

    return this.orderRepository.save(order)
  }

  findAll(userId: string) {
    return this.orderRepository.find({
      where: { userId },
      relations: { items: true }
    })
  }

  async findOne(id: string, userId?: string) {
    const order = await this.orderRepository.findOne({
      where: { orderId: id },
      relations: { items: true }
    })

    if(!order || (userId && order.userId !== userId)) {
      throw new NotFoundException("Pedido não encontrado")
    }

    return order
  }

  async update(id: string, userId: string, updateOrderDto: UpdateOrderDto) {
    const order = await this.findOne(id, userId)

    if(updateOrderDto.items) {
      const products = await this.findProducts(updateOrderDto.items)

      if(order.items.length > 0) {
        await this.orderItemRepository.remove(order.items)
      }

      order.items = products.map((product) => this.orderItemRepository.create({
        productId: product.productId,
      }))
    }

    return this.orderRepository.save(order)
  }

  async updateStatus(id: string, status: string) {
    const order = await this.findOne(id)

    order.status = status

    return this.orderRepository.save(order)
  }

  async remove(id: string, userId: string) {
    const order = await this.findOne(id, userId)

    return this.orderRepository.delete(order.orderId)
  }

  private async findProducts(items: CreateOrderItemDto[]) {
    if(!items || items.length === 0) {
      throw new BadRequestException("Pedido precisa de ao menos um item")
    }

    const productIds = [...new Set(items.map((item) => item.productId))]

    const products = await this.productRepository.findBy({
      productId: In(productIds)
    })

    if(products.length !== productIds.length) {
      throw new NotFoundException("Produto não encontrado")
    }

    return products
  }
}
