import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Order } from 'src/orders/entities/order.entity';
import { OrdersService } from 'src/orders/orders.service';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { Payment } from './entities/payment.entity';
import { PagsmilePayin, PagsmileService } from './pagsmile.service';
import {
  ACTIVE_PAYMENT_STATUSES,
  BLOCKING_PAYMENT_STATUSES,
  canTransition,
  PAGSMILE_STATUSES,
  PaymentStatus,
} from './payment-status';

export interface PagsmileNotification {
  trade_no?: string;
  out_trade_no?: string;
  trade_status: string;
  amount?: string | number;
  order_amount?: string | number;
  currency?: string;
  order_currency?: string;
}

const DEFAULT_RECONCILE_DELAY_MS = 120000;
const RECONCILE_BATCH_SIZE = 50;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Costumer)
    private readonly costumerRepository: Repository<Costumer>,
    private readonly ordersService: OrdersService,
    private readonly pagsmileService: PagsmileService,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async create(
    userId: string,
    createPaymentDto: CreatePaymentDto,
  ): Promise<Payment> {
    const costumer = await this.costumerRepository.findOne({
      where: { userId },
    });

    if (!costumer) {
      throw new NotFoundException('Costumer não encontrado');
    }

    if (!costumer.document || !costumer.documentType) {
      throw new BadRequestException('Costumer sem CPF/CNPJ cadastrado');
    }

    const reservation = await this.reservePayment(
      userId,
      createPaymentDto.orderId,
    );

    if (!reservation.created) {
      return this.resolvePayment(reservation.payment.paymentId, () =>
        this.create(userId, createPaymentDto),
      );
    }

    try {
      return await this.processPayment(
        reservation.payment.paymentId,
        reservation.order,
        costumer,
      );
    } catch (error) {
      await this.markUnknown(reservation.payment.paymentId);
      throw error;
    }
  }

  async findOne(id: string, userId: string) {
    const payment = await this.paymentRepository.findOne({
      where: { paymentId: id },
    });

    if (!payment) {
      throw new NotFoundException('Pagamento não encontrado');
    }

    await this.ordersService.findOne(payment.orderId, userId);

    return payment;
  }

  async handleNotification(
    signature: string | undefined,
    rawBody: Buffer | undefined,
    body: PagsmileNotification,
  ) {
    if (!this.pagsmileService.verifyNotificationSignature(signature, rawBody)) {
      throw new UnauthorizedException('Assinatura inválida');
    }

    if (!body.trade_no && !body.out_trade_no) {
      throw new BadRequestException(
        'Notificação sem identificador do pagamento',
      );
    }

    if (!body.trade_status || !PAGSMILE_STATUSES.includes(body.trade_status)) {
      throw new BadRequestException('Status de pagamento inválido');
    }

    await this.dataSource.transaction(async (manager) => {
      const where = body.trade_no
        ? { tradeNo: body.trade_no }
        : { outTradeNo: body.out_trade_no };

      const payment = await manager.findOne(Payment, {
        where,
        lock: { mode: 'pessimistic_write' },
      });

      if (!payment) {
        this.logger.warn(
          `Notificação sem pagamento correspondente: ${body.trade_no ?? body.out_trade_no}`,
        );
        return;
      }

      if (body.out_trade_no && payment.outTradeNo !== body.out_trade_no) {
        throw new BadRequestException('Notificação inconsistente');
      }

      if (
        body.trade_no &&
        payment.tradeNo &&
        payment.tradeNo !== body.trade_no
      ) {
        throw new BadRequestException('Notificação inconsistente');
      }

      this.assertAmountMatches(payment, body);

      if (!canTransition(payment.status, body.trade_status)) {
        this.logger.debug(
          `Transição ignorada ${payment.status} -> ${body.trade_status} (${payment.paymentId})`,
        );
        return;
      }

      payment.status = body.trade_status;
      payment.notificationRaw = body as unknown as Record<string, unknown>;

      if (payment.status === PaymentStatus.SUCCESS && !payment.paidAt) {
        payment.paidAt = new Date();
      }

      await manager.save(payment);
      await manager.update(
        Order,
        { orderId: payment.orderId },
        { status: payment.status },
      );

      this.logger.log(
        `Pagamento ${payment.paymentId} atualizado para ${payment.status}`,
      );
    });

    return 'success';
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async reconcilePendingPayments() {
    const pending = await this.paymentRepository
      .createQueryBuilder('payment')
      .where('payment.status IN (:...statuses)', {
        statuses: ACTIVE_PAYMENT_STATUSES,
      })
      .andWhere(
        "payment.createdAt <= now() - (:delay || ' milliseconds')::interval",
        {
          delay: String(this.reconcileDelayMs()),
        },
      )
      .orderBy('payment.createdAt', 'ASC')
      .take(RECONCILE_BATCH_SIZE)
      .getMany();

    if (pending.length === 0) {
      return;
    }

    this.logger.log(`Reconciliando ${pending.length} pagamento(s) pendente(s)`);

    for (const payment of pending) {
      try {
        await this.reconcilePayment(payment.paymentId);
      } catch (error) {
        this.logger.warn(
          `Falha ao reconciliar ${payment.paymentId}: ${this.errorMessage(error)}`,
        );
      }
    }
  }

  private async reconcilePayment(paymentId: string) {
    await this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { paymentId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!payment || !ACTIVE_PAYMENT_STATUSES.includes(payment.status)) {
        return;
      }

      const response = await this.pagsmileService.queryPayin(
        payment.outTradeNo,
      );

      if (response) {
        await this.applyGatewayResult(manager, payment, response);
        return;
      }

      if (payment.status === PaymentStatus.PROCESSING) {
        this.logger.warn(
          `Pagamento ${payment.paymentId} PROCESSING sem trade no gateway`,
        );
        return;
      }

      payment.status = PaymentStatus.EXPIRED;

      await manager.save(payment);
      await this.expireOrder(manager, payment.orderId);

      this.logger.warn(
        `Pagamento ${payment.paymentId} expirado localmente (trade não encontrado)`,
      );
    });
  }

  private async reservePayment(
    userId: string,
    orderId: string,
  ): Promise<{
    created: boolean;
    order: Order;
    payment: Payment;
  }> {
    return this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        orderId,
      ]);

      const order = await manager.findOne(Order, {
        where: { orderId },
        relations: { items: { product: true } },
      });

      if (!order || order.userId !== userId) {
        throw new NotFoundException('Pedido não encontrado');
      }

      const payments = await manager.find(Payment, {
        where: { orderId },
        order: { attempt: 'DESC' },
      });

      const blocking = payments.find((payment) =>
        BLOCKING_PAYMENT_STATUSES.includes(payment.status),
      );

      if (blocking) {
        return {
          created: false as const,
          order,
          payment: blocking,
        };
      }

      if (
        ([PaymentStatus.SUCCESS, PaymentStatus.REFUNDED] as string[]).includes(
          order.status,
        )
      ) {
        throw new ConflictException('Pedido já foi pago');
      }

      const attempt = (payments[0]?.attempt ?? 0) + 1;
      const outTradeNo =
        attempt === 1 ? order.orderId : `${order.orderId}-${attempt}`;
      const amount = this.orderAmount(order);

      const payment = await manager.save(
        manager.create(Payment, {
          outTradeNo,
          orderId: order.orderId,
          attempt,
          amount,
          method: 'PIX',
          status: PaymentStatus.CREATING,
        }),
      );

      await manager.update(
        Order,
        { orderId: order.orderId },
        { status: 'PENDING' },
      );

      return {
        created: true as const,
        order,
        payment,
      };
    });
  }

  private async processPayment(
    paymentId: string,
    order: Order,
    costumer: Costumer,
  ): Promise<Payment> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { paymentId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!payment) {
        throw new NotFoundException('Pagamento não encontrado');
      }

      if (
        payment.status !== PaymentStatus.CREATING &&
        payment.status !== PaymentStatus.UNKNOWN
      ) {
        return payment;
      }

      let response: PagsmilePayin;

      try {
        response = await this.pagsmileService.createPayin(
          order,
          costumer,
          payment.amount,
          payment.outTradeNo,
        );
      } catch (error) {
        const recovered = await this.tryQueryPayin(payment.outTradeNo);

        if (recovered) {
          return this.applyGatewayResult(manager, payment, recovered);
        }

        throw error;
      }

      return this.applyGatewayResult(manager, payment, response);
    });
  }

  private async resolvePayment(
    paymentId: string,
    retry: () => Promise<Payment>,
  ): Promise<Payment> {
    const payment = await this.dataSource.transaction(async (manager) => {
      const current = await manager.findOne(Payment, {
        where: { paymentId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!current) {
        return null;
      }

      if (
        current.status !== PaymentStatus.CREATING &&
        current.status !== PaymentStatus.UNKNOWN
      ) {
        return current;
      }

      const response = await this.pagsmileService.queryPayin(
        current.outTradeNo,
      );

      if (response) {
        return this.applyGatewayResult(manager, current, response);
      }

      if (current.status === PaymentStatus.UNKNOWN) {
        current.status = PaymentStatus.EXPIRED;

        await manager.save(current);
        await this.expireOrder(manager, current.orderId);

        this.logger.warn(
          `Pagamento ${current.paymentId} expirado localmente (trade não encontrado)`,
        );
        return null;
      }

      return current;
    });

    if (!payment) {
      return retry();
    }

    return payment;
  }

  private async applyGatewayResult(
    manager: EntityManager,
    payment: Payment,
    response: PagsmilePayin,
  ): Promise<Payment> {
    if (!response.trade_no || !response.trade_status) {
      throw new BadGatewayException('Resposta inválida do PagSmile');
    }

    if (!PAGSMILE_STATUSES.includes(response.trade_status)) {
      throw new BadGatewayException('Status inválido do PagSmile');
    }

    const statusChanged = canTransition(payment.status, response.trade_status);

    payment.tradeNo = response.trade_no;
    payment.qrCode = response.qr_code ?? payment.qrCode;
    payment.qrCodeUrl = response.qr_code_url ?? payment.qrCodeUrl;
    payment.qrCodeImg = response.qr_code_img ?? payment.qrCodeImg;
    payment.payUrl = response.pay_url ?? payment.payUrl;
    payment.gatewayResponse = response as unknown as Record<string, unknown>;

    if (statusChanged) {
      payment.status = response.trade_status;

      if (payment.status === PaymentStatus.SUCCESS && !payment.paidAt) {
        payment.paidAt = new Date();
      }
    }

    await manager.save(payment);

    if (statusChanged) {
      await manager.update(
        Order,
        { orderId: payment.orderId },
        { status: payment.status },
      );
      this.logger.log(
        `Pagamento ${payment.paymentId} atualizado para ${payment.status}`,
      );
    }

    return payment;
  }

  private async markUnknown(paymentId: string) {
    await this.paymentRepository.update(
      { paymentId, status: PaymentStatus.CREATING },
      { status: PaymentStatus.UNKNOWN },
    );

    this.logger.warn(`Pagamento ${paymentId} marcado como UNKNOWN`);
  }

  private async expireOrder(manager: EntityManager, orderId: string) {
    await manager.update(
      Order,
      { orderId, status: In(['PENDING', PaymentStatus.PROCESSING]) },
      { status: PaymentStatus.EXPIRED },
    );
  }

  private async tryQueryPayin(
    outTradeNo: string,
  ): Promise<PagsmilePayin | null> {
    try {
      return await this.pagsmileService.queryPayin(outTradeNo);
    } catch (error) {
      this.logger.warn(
        `Falha ao consultar trade ${outTradeNo}: ${this.errorMessage(error)}`,
      );
      return null;
    }
  }

  private assertAmountMatches(payment: Payment, body: PagsmileNotification) {
    const amount = body.amount ?? body.order_amount;

    if (amount !== undefined && amount !== null && amount !== '') {
      if (Number(amount) !== Number(payment.amount)) {
        throw new BadRequestException('Valor da notificação não confere');
      }
    }

    const currency = body.currency ?? body.order_currency;

    if (currency && currency !== 'BRL') {
      throw new BadRequestException('Moeda da notificação não confere');
    }
  }

  private orderAmount(order: Order) {
    const amountInCents = order.items.reduce((total, item) => {
      return (
        total + Math.round(Number(item.unitPrice ?? item.product.price) * 100)
      );
    }, 0);

    if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
      throw new BadRequestException('Valor do pedido inválido');
    }

    return (amountInCents / 100).toFixed(2);
  }

  private reconcileDelayMs() {
    const delay = Number(this.configService.get('PAGSMILE_RECONCILE_DELAY_MS'));

    if (!Number.isFinite(delay) || delay < 0) {
      return DEFAULT_RECONCILE_DELAY_MS;
    }

    return delay;
  }

  private errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }
}
