import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Order } from 'src/orders/entities/order.entity';
import { User } from './entities/user.entity';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { UserRole } from './enums/user-role.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async create(userDto: CreateUserDto) {
    const user = await this.userRepository.findOne({
      where: { email: userDto.email },
    });

    if (user) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const hashedPassword = await bcrypt.hash(userDto.password, 12);

    const newUser = this.userRepository.create({
      name: userDto.name,
      email: userDto.email,
      password: hashedPassword,
      role: userDto.role ?? UserRole.CUSTOMER,
      document: userDto.document,
      documentType: userDto.documentType,
      phone: userDto.phone,
    });

    return await this.userRepository.save(newUser);
  }

  findAll(userId: string) {
    return this.userRepository.find({
      where: { userId },
    });
  }

  async findOne(id: string, requesterId?: string) {
    const user = await this.userRepository.findOne({
      where: { userId: id },
    });

    if (!user || (requesterId && user.userId !== requesterId)) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return user;
  }

  async remove(id: string, requesterId?: string) {
    const user = await this.findOne(id, requesterId);
    const order = await this.orderRepository.findOne({
      where: { userId: user.userId },
    });

    if (order) {
      throw new ConflictException(
        'Usuário possui pedidos e não pode ser removido',
      );
    }

    return this.userRepository.delete(user.userId);
  }
}
