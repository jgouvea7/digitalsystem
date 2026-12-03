import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateCostumerDto } from './dto/create-costumer.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Costumer } from './entities/costumer.entity';
import * as bcrypt from "bcrypt"
import { Repository } from 'typeorm';


@Injectable()
export class CostumersService {
  constructor(
    @InjectRepository(Costumer) private readonly costumerRepository: Repository<Costumer>,
  ) {}

  async create(costumerDto: CreateCostumerDto) {
    const costumer = await this.costumerRepository.findOne({
      where: { email: costumerDto.email }
    })

    if(costumer) {
      throw new ConflictException("E-mail já cadastrado")
    }

    const hashedPassword = await bcrypt.hash(costumerDto.password, 12)

    return await this.costumerRepository.save({
      name: costumerDto.name,
      email: costumerDto.email,
      password: hashedPassword,
      document: costumerDto.document,
      documentType: costumerDto.documentType,
      phone: costumerDto.phone
    })
  }

  findAll(userId: string) {
    return this.costumerRepository.find({
      where: { userId }
    })
  }

  async findOne(id: string, requesterId?: string) {
    const costumer = await this.costumerRepository.findOne({
      where: {userId: id}
    })

    if(!costumer || (requesterId && costumer.userId !== requesterId)) {
      throw new NotFoundException("Costumer não encontrado")
    }

    return costumer;
  }


  async remove(id: string, requesterId?: string) {
    const costumer = await this.findOne(id, requesterId)

    return this.costumerRepository.delete(costumer.userId)
  }
}
