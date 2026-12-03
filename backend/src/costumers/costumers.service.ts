import { Injectable } from '@nestjs/common';
import { CreateCostumerDto } from './dto/create-costumer.dto';
import { UpdateCostumerDto } from './dto/update-costumer.dto';

@Injectable()
export class CostumersService {
  create(createCostumerDto: CreateCostumerDto) {
    return 'This action adds a new costumer';
  }


  remove(id: number) {
    return `This action removes a #${id} costumer`;
  }
}
