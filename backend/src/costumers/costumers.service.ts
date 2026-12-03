import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateCostumerDto } from './dto/create-costumer.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Order } from 'src/orders/entities/order.entity';
import { Costumer } from './entities/costumer.entity';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';

@Injectable()
export class CostumersService {
  constructor(
    @InjectRepository(Costumer)
    private readonly costumerRepository: Repository<Costumer>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async create(costumerDto: CreateCostumerDto) {
    const costumer = await this.costumerRepository.findOne({
      where: { email: costumerDto.email },
    });

    if (costumer) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const hashedPassword = await bcrypt.hash(costumerDto.password, 12);

    const newCostumer = this.costumerRepository.create({
      name: costumerDto.name,
      email: costumerDto.email,
      password: hashedPassword,
      document: costumerDto.document,
      documentType: costumerDto.documentType,
      phone: costumerDto.phone,
    });

    return await this.costumerRepository.save(newCostumer);
  }

  findAll(userId: string) {
    return this.costumerRepository.find({
      where: { userId },
    });
  }

  async findOne(id: string, requesterId?: string) {
    const costumer = await this.costumerRepository.findOne({
      where: { userId: id },
    });

    if (!costumer || (requesterId && costumer.userId !== requesterId)) {
      throw new NotFoundException('Costumer não encontrado');
    }

    return costumer;
  }

  async remove(id: string, requesterId?: string) {
    const costumer = await this.findOne(id, requesterId);
    const order = await this.orderRepository.findOne({
      where: { userId: costumer.userId },
    });

    if (order) {
      throw new ConflictException(
        'Usuário possui pedidos e não pode ser removido',
      );
    }

    return this.costumerRepository.delete(costumer.userId);
  }
}
