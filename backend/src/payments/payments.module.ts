import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { OrdersModule } from 'src/orders/orders.module';
import { Payment } from './entities/payment.entity';
import { PagsmileService } from './pagsmile.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Costumer]),
    OrdersModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, PagsmileService],
})
export class PaymentsModule {}
