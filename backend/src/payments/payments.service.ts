import { BadGatewayException, BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Order } from 'src/orders/entities/order.entity';
import { OrdersService } from 'src/orders/orders.service';
import { Repository } from 'typeorm';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { Payment } from './entities/payment.entity';
import { PagsmileService } from './pagsmile.service';

export interface PagsmileNotification {
  trade_no: string;
  out_trade_no: string;
  trade_status: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Costumer) private readonly costumerRepository: Repository<Costumer>,
    private readonly ordersService: OrdersService,
    private readonly pagsmileService: PagsmileService,
  ) {}

  async create(userId: string, createPaymentDto: CreatePaymentDto) {
    const order = await this.ordersService.findOne(createPaymentDto.orderId, userId)

    const costumer = await this.costumerRepository.findOne({
      where: { userId }
    })

    if(!costumer) {
      throw new NotFoundException("Costumer não encontrado")
    }

    if(!costumer.document || !costumer.documentType) {
      throw new BadRequestException("Costumer sem CPF/CNPJ cadastrado")
    }

    const existing = await this.paymentRepository.findOne({
      where: { outTradeNo: order.orderId }
    })

    if(existing) {
      throw new ConflictException("Pedido já possui pagamento")
    }

    const amount = this.orderAmount(order)
    const response = await this.pagsmileService.createPayin(order, costumer, amount)

    if(!response.trade_no || !response.trade_status) {
      throw new BadGatewayException("Resposta inválida do PagSmile")
    }

    const payment = await this.paymentRepository.save(this.paymentRepository.create({
      tradeNo: response.trade_no,
      outTradeNo: order.orderId,
      orderId: order.orderId,
      amount,
      method: 'PIX',
      status: response.trade_status,
      qrCode: response.qr_code,
      qrCodeUrl: response.qr_code_url,
      qrCodeImg: response.qr_code_img,
      payUrl: response.pay_url,
    }))

    await this.ordersService.updateStatus(order.orderId, response.trade_status)

    return payment
  }

  async findOne(id: string, userId: string) {
    const payment = await this.paymentRepository.findOne({
      where: { paymentId: id }
    })

    if(!payment) {
      throw new NotFoundException("Pagamento não encontrado")
    }

    await this.ordersService.findOne(payment.orderId, userId)

    return payment
  }

  async handleNotification(
    signature: string | undefined,
    rawBody: Buffer | undefined,
    body: PagsmileNotification,
  ) {
    if(!this.pagsmileService.verifyNotificationSignature(signature, rawBody)) {
      throw new UnauthorizedException("Assinatura inválida")
    }

    if(!body.trade_no && !body.out_trade_no) {
      throw new BadRequestException("Notificação sem identificador do pagamento")
    }

    const where = body.trade_no
      ? { tradeNo: body.trade_no }
      : { outTradeNo: body.out_trade_no }

    const payment = await this.paymentRepository.findOne({ where })

    if(!payment) {
      throw new NotFoundException("Pagamento não encontrado")
    }

    payment.status = body.trade_status

    await this.paymentRepository.save(payment)
    await this.ordersService.updateStatus(payment.orderId, body.trade_status)

    return 'success'
  }

  private orderAmount(order: Order) {
    const amount = order.items.reduce((total, item) => total + Number(item.product.price), 0)

    if(!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException("Valor do pedido inválido")
    }

    return amount.toFixed(2)
  }
}
