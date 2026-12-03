import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CostumersService } from './costumers.service';
import { CostumersController } from './costumers.controller';
import { Costumer } from './entities/costumer.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Costumer])],
  controllers: [CostumersController],
  providers: [CostumersService],
})
export class CostumersModule {}
