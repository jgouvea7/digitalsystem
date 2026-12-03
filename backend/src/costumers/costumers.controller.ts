import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { CostumersService } from './costumers.service';
import { CreateCostumerDto } from './dto/create-costumer.dto';

@Controller('costumers')
export class CostumersController {
  constructor(private readonly costumersService: CostumersService) {}

  @Post()
  create(@Body() createCostumerDto: CreateCostumerDto) {
    return this.costumersService.create(createCostumerDto);
  }

  @Get()
  findAll() {
    return this.costumersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.costumersService.findOne(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.costumersService.remove(id);
  }
}
