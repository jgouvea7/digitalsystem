import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Order } from 'src/orders/entities/order.entity';
import { OrdersService } from 'src/orders/orders.service';
import { Payment } from './entities/payment.entity';
import { PagsmileNotification, PaymentsService } from './payments.service';
import { PagsmilePayin, PagsmileService } from './pagsmile.service';
import { PaymentStatus } from './payment-status';

interface PaymentsServicePrivate {
  reservePayment: (
    userId: string,
    orderId: string,
  ) => Promise<{ created: boolean; order: Order; payment: Payment }>;
  processPayment: (
    paymentId: string,
    order: Order,
    costumer: Costumer,
  ) => Promise<Payment>;
  resolvePayment: (
    paymentId: string,
    retry: () => Promise<Payment>,
  ) => Promise<Payment>;
  applyGatewayResult: (
    manager: EntityManager,
    payment: Payment,
    response: PagsmilePayin,
  ) => Promise<Payment>;
  reconcilePayment: (paymentId: string) => Promise<void>;
  tryQueryPayin: (outTradeNo: string) => Promise<PagsmilePayin | null>;
  markUnknown: (paymentId: string) => Promise<void>;
  orderAmount: (order: Order) => string;
  assertAmountMatches: (payment: Payment, body: PagsmileNotification) => void;
  reconcileDelayMs: () => number;
}

describe('PaymentsService', () => {
  const paymentRepository = {
    findOne: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const costumerRepository = {
    findOne: jest.fn(),
  };

  const ordersService = {
    findOne: jest.fn(),
  };

  const pagsmileService = {
    createPayin: jest.fn(),
    queryPayin: jest.fn(),
    verifyNotificationSignature: jest.fn(),
  };

  const configService = {
    get: jest.fn(),
  };

  const manager = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    query: jest.fn(),
  };

  const dataSource = {
    transaction: jest.fn(),
  };

  const costumer = {
    userId: 'user-id',
    name: 'Cliente',
    email: 'cliente@example.com',
    document: '12345678909',
    documentType: 'CPF',
  } as Costumer;

  const makeOrder = (overrides: Partial<Order> = {}) =>
    ({
      orderId: 'order-id',
      userId: costumer.userId,
      status: 'PENDING',
      items: [
        {
          productId: 'product-id',
          unitPrice: '12.34',
          product: { productId: 'product-id', price: '12.34' },
        },
      ],
      ...overrides,
    }) as Order;

  const makePayment = (overrides: Partial<Payment> = {}) =>
    ({
      paymentId: 'payment-id',
      orderId: 'order-id',
      outTradeNo: 'order-id',
      tradeNo: 'trade-id',
      amount: '12.34',
      method: 'PIX',
      status: PaymentStatus.PROCESSING,
      attempt: 1,
      ...overrides,
    }) as Payment;

  const gatewayResponse = (
    overrides: Partial<PagsmilePayin> = {},
  ): PagsmilePayin => ({
    code: '10000',
    msg: 'ok',
    trade_no: 'trade-id',
    trade_status: PaymentStatus.PROCESSING,
    ...overrides,
  });

  let service: PaymentsService;
  let privateService: PaymentsServicePrivate;

  beforeEach(() => {
    jest.resetAllMocks();

    dataSource.transaction.mockImplementation(
      async (callback: (entityManager: EntityManager) => unknown) => {
        return callback(manager as unknown as EntityManager);
      },
    );
    manager.save.mockImplementation(async (data) => data);
    manager.create.mockImplementation((_entity, data) => data);
    manager.update.mockResolvedValue({ affected: 1 });
    manager.query.mockResolvedValue([]);
    configService.get.mockImplementation(
      (key: string, defaultValue?: unknown) => {
        if (key === 'PAGSMILE_RECONCILE_DELAY_MS') {
          return '0';
        }

        return defaultValue;
      },
    );

    service = new PaymentsService(
      paymentRepository as unknown as Repository<Payment>,
      costumerRepository as unknown as Repository<Costumer>,
      ordersService as unknown as OrdersService,
      pagsmileService as unknown as PagsmileService,
      dataSource as unknown as DataSource,
      configService as unknown as ConfigService,
    );
    privateService = service as unknown as PaymentsServicePrivate;
  });

  describe('create', () => {
    it('retorna NotFound quando o cliente não existe', async () => {
      costumerRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create('user-id', { orderId: 'order-id' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna BadRequest quando o cliente não possui documento', async () => {
      costumerRepository.findOne.mockResolvedValue({
        ...costumer,
        document: undefined,
      });

      await expect(
        service.create('user-id', { orderId: 'order-id' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna pagamento bloqueante sem chamar o gateway', async () => {
      const existingPayment = makePayment({ status: PaymentStatus.PROCESSING });
      costumerRepository.findOne.mockResolvedValue(costumer);
      jest.spyOn(privateService, 'reservePayment').mockResolvedValue({
        created: false,
        order: makeOrder(),
        payment: existingPayment,
      });
      const resolveSpy = jest
        .spyOn(privateService, 'resolvePayment')
        .mockResolvedValue(existingPayment);
      const processSpy = jest.spyOn(privateService, 'processPayment');

      const result = await service.create('user-id', { orderId: 'order-id' });

      expect(result).toBe(existingPayment);
      expect(resolveSpy).toHaveBeenCalled();
      expect(processSpy).not.toHaveBeenCalled();
    });

    it('retorna o pagamento processado com sucesso', async () => {
      const processed = makePayment({ status: PaymentStatus.PROCESSING });
      costumerRepository.findOne.mockResolvedValue(costumer);
      jest.spyOn(privateService, 'reservePayment').mockResolvedValue({
        created: true,
        order: makeOrder(),
        payment: processed,
      });
      jest.spyOn(privateService, 'processPayment').mockResolvedValue(processed);
      const markUnknown = jest.spyOn(privateService, 'markUnknown');

      await expect(
        service.create('user-id', { orderId: 'order-id' }),
      ).resolves.toBe(processed);
      expect(markUnknown).not.toHaveBeenCalled();
    });

    it('marca UNKNOWN e propaga erro do gateway', async () => {
      const processed = makePayment({ status: PaymentStatus.CREATING });
      const error = new BadGatewayException('gateway');
      costumerRepository.findOne.mockResolvedValue(costumer);
      jest.spyOn(privateService, 'reservePayment').mockResolvedValue({
        created: true,
        order: makeOrder(),
        payment: processed,
      });
      jest.spyOn(privateService, 'processPayment').mockRejectedValue(error);
      const markUnknown = jest
        .spyOn(privateService, 'markUnknown')
        .mockResolvedValue();

      await expect(
        service.create('user-id', { orderId: 'order-id' }),
      ).rejects.toBe(error);
      expect(markUnknown).toHaveBeenCalledWith(processed.paymentId);
    });
  });

  describe('findOne', () => {
    it('retorna NotFound quando o pagamento não existe', async () => {
      paymentRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findOne('missing', 'user-id'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('valida o ownership pelo pedido', async () => {
      const payment = makePayment();
      paymentRepository.findOne.mockResolvedValue(payment);
      ordersService.findOne.mockRejectedValue(
        new NotFoundException('Pedido não encontrado'),
      );

      await expect(
        service.findOne(payment.paymentId, 'outro'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna o pagamento do dono', async () => {
      const payment = makePayment();
      paymentRepository.findOne.mockResolvedValue(payment);
      ordersService.findOne.mockResolvedValue(makeOrder());

      await expect(service.findOne(payment.paymentId, 'user-id')).resolves.toBe(
        payment,
      );
    });
  });

  describe('handleNotification', () => {
    const rawBody = Buffer.from('{}');

    const notification = (overrides: Partial<PagsmileNotification> = {}) =>
      ({
        trade_no: 'trade-id',
        out_trade_no: 'order-id',
        trade_status: PaymentStatus.SUCCESS,
        amount: '12.34',
        currency: 'BRL',
        ...overrides,
      }) as PagsmileNotification;

    beforeEach(() => {
      pagsmileService.verifyNotificationSignature.mockReturnValue(true);
    });

    it('retorna Unauthorized com assinatura inválida', async () => {
      pagsmileService.verifyNotificationSignature.mockReturnValue(false);

      await expect(
        service.handleNotification('bad', rawBody, notification()),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('retorna BadRequest sem identificador do pagamento', async () => {
      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ trade_no: undefined, out_trade_no: undefined }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna BadRequest com status inválido', async () => {
      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ trade_status: 'INVALID' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna sucesso para pagamento desconhecido sem alterar dados', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(
        service.handleNotification('sig', rawBody, notification()),
      ).resolves.toBe('success');
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('retorna BadRequest quando out_trade_no é inconsistente', async () => {
      manager.findOne.mockResolvedValue(makePayment({ outTradeNo: 'outro' }));

      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ out_trade_no: 'order-id' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna BadRequest quando trade_no é inconsistente', async () => {
      manager.findOne.mockResolvedValue(makePayment({ tradeNo: 'outro' }));

      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ trade_no: 'trade-id' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna BadRequest quando o valor não confere', async () => {
      manager.findOne.mockResolvedValue(makePayment());

      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ amount: '99.99' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retorna BadRequest quando a moeda não é BRL', async () => {
      manager.findOne.mockResolvedValue(makePayment());

      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ currency: 'USD' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('ignora transição inválida e confirma a notificação', async () => {
      manager.findOne.mockResolvedValue(
        makePayment({ status: PaymentStatus.SUCCESS }),
      );

      await expect(
        service.handleNotification(
          'sig',
          rawBody,
          notification({ trade_status: PaymentStatus.PROCESSING }),
        ),
      ).resolves.toBe('success');
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('aplica SUCCESS, grava paidAt e atualiza o pedido', async () => {
      const payment = makePayment({
        status: PaymentStatus.PROCESSING,
        paidAt: undefined,
      });
      manager.findOne.mockResolvedValue(payment);

      await expect(
        service.handleNotification('sig', rawBody, notification()),
      ).resolves.toBe('success');

      expect(payment.status).toBe(PaymentStatus.SUCCESS);
      expect(payment.paidAt).toBeDefined();
      expect(payment.notificationRaw).toEqual(notification());
      expect(manager.save).toHaveBeenCalledWith(payment);
      expect(manager.update).toHaveBeenCalledWith(
        Order,
        { orderId: payment.orderId },
        { status: PaymentStatus.SUCCESS },
      );
    });
  });

  describe('reconcilePendingPayments', () => {
    const queryBuilder = {
      where: jest.fn(),
      andWhere: jest.fn(),
      orderBy: jest.fn(),
      take: jest.fn(),
      getMany: jest.fn(),
    };

    beforeEach(() => {
      queryBuilder.where.mockReturnValue(queryBuilder);
      queryBuilder.andWhere.mockReturnValue(queryBuilder);
      queryBuilder.orderBy.mockReturnValue(queryBuilder);
      queryBuilder.take.mockReturnValue(queryBuilder);
      paymentRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    });

    it('não reconcilia quando não há pendentes', async () => {
      queryBuilder.getMany.mockResolvedValue([]);
      const reconcileSpy = jest.spyOn(privateService, 'reconcilePayment');

      await service.reconcilePendingPayments();

      expect(reconcileSpy).not.toHaveBeenCalled();
    });

    it('continua reconciliando após falha de um pagamento', async () => {
      queryBuilder.getMany.mockResolvedValue([
        makePayment(),
        makePayment({ paymentId: 'payment-2' }),
      ]);
      const reconcileSpy = jest
        .spyOn(privateService, 'reconcilePayment')
        .mockRejectedValueOnce(new Error('falha'))
        .mockResolvedValueOnce();

      await service.reconcilePendingPayments();

      expect(reconcileSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('reconcilePayment', () => {
    it('ignora pagamento inexistente ou fora de estado ativo', async () => {
      manager.findOne.mockResolvedValueOnce(null);
      await privateService.reconcilePayment('payment-id');
      expect(pagsmileService.queryPayin).not.toHaveBeenCalled();

      manager.findOne.mockResolvedValueOnce(
        makePayment({ status: PaymentStatus.SUCCESS }),
      );
      await privateService.reconcilePayment('payment-id');
      expect(pagsmileService.queryPayin).not.toHaveBeenCalled();
    });

    it('aplica a resposta encontrada no gateway', async () => {
      const payment = makePayment({ status: PaymentStatus.PROCESSING });
      const response = gatewayResponse({ trade_status: PaymentStatus.SUCCESS });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(response);
      const applySpy = jest
        .spyOn(privateService, 'applyGatewayResult')
        .mockResolvedValue(payment);

      await privateService.reconcilePayment(payment.paymentId);

      expect(applySpy).toHaveBeenCalledWith(manager, payment, response);
    });

    it('mantém PROCESSING quando o trade não existe no gateway', async () => {
      const payment = makePayment({ status: PaymentStatus.PROCESSING });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(null);

      await privateService.reconcilePayment(payment.paymentId);

      expect(payment.status).toBe(PaymentStatus.PROCESSING);
      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('expira CREATING sem trade no gateway e atualiza o pedido', async () => {
      const payment = makePayment({ status: PaymentStatus.CREATING });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(null);

      await privateService.reconcilePayment(payment.paymentId);

      expect(payment.status).toBe(PaymentStatus.EXPIRED);
      expect(manager.save).toHaveBeenCalledWith(payment);
      expect(manager.update).toHaveBeenCalledWith(
        Order,
        { orderId: payment.orderId, status: expect.anything() },
        { status: PaymentStatus.EXPIRED },
      );
    });
  });

  describe('reservePayment', () => {
    it('retorna NotFound quando o pedido não existe ou é de outro usuário', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        privateService.reservePayment('user-id', 'order-id'),
      ).rejects.toBeInstanceOf(NotFoundException);

      manager.findOne.mockResolvedValue(makeOrder({ userId: 'outro' }));
      await expect(
        privateService.reservePayment('user-id', 'order-id'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna pagamento bloqueante existente', async () => {
      const blocking = makePayment({ status: PaymentStatus.PROCESSING });
      manager.findOne.mockResolvedValue(makeOrder());
      manager.find.mockResolvedValue([blocking]);

      await expect(
        privateService.reservePayment('user-id', 'order-id'),
      ).resolves.toEqual({
        created: false,
        order: expect.anything(),
        payment: blocking,
      });
    });

    it('retorna Conflict quando o pedido já foi pago', async () => {
      manager.findOne.mockResolvedValue(
        makeOrder({ status: PaymentStatus.SUCCESS }),
      );
      manager.find.mockResolvedValue([]);

      await expect(
        privateService.reservePayment('user-id', 'order-id'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('cria primeira tentativa com outTradeNo igual ao pedido', async () => {
      manager.findOne.mockResolvedValue(makeOrder());
      manager.find.mockResolvedValue([]);

      const result = await privateService.reservePayment('user-id', 'order-id');

      expect(result.created).toBe(true);
      expect(result.payment).toEqual(
        expect.objectContaining({
          outTradeNo: 'order-id',
          attempt: 1,
          amount: '12.34',
          method: 'PIX',
          status: PaymentStatus.CREATING,
        }),
      );
    });

    it('cria tentativa seguinte com sufixo e soma centavos sem float', async () => {
      manager.findOne.mockResolvedValue(
        makeOrder({
          items: [
            { unitPrice: '0.10', product: { price: '0.10' } },
            { unitPrice: '0.20', product: { price: '0.20' } },
          ] as Order['items'],
        }),
      );
      manager.find.mockResolvedValue([
        makePayment({ attempt: 1, status: PaymentStatus.EXPIRED }),
      ]);

      const result = await privateService.reservePayment('user-id', 'order-id');

      expect(result.payment.outTradeNo).toBe('order-id-2');
      expect(result.payment.attempt).toBe(2);
      expect(result.payment.amount).toBe('0.30');
    });

    it('retorna BadRequest para pedido sem itens', async () => {
      manager.findOne.mockResolvedValue(makeOrder({ items: [] }));
      manager.find.mockResolvedValue([]);

      await expect(
        privateService.reservePayment('user-id', 'order-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('processPayment', () => {
    it('retorna NotFound quando o pagamento não existe', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(
        privateService.processPayment('payment-id', makeOrder(), costumer),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna pagamento quando já saiu de CREATING/UNKNOWN', async () => {
      const payment = makePayment({ status: PaymentStatus.SUCCESS });
      manager.findOne.mockResolvedValue(payment);

      await expect(
        privateService.processPayment(payment.paymentId, makeOrder(), costumer),
      ).resolves.toBe(payment);
      expect(pagsmileService.createPayin).not.toHaveBeenCalled();
    });

    it('aplica resultado do createPayin', async () => {
      const payment = makePayment({ status: PaymentStatus.CREATING });
      const response = gatewayResponse();
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.createPayin.mockResolvedValue(response);
      const applySpy = jest
        .spyOn(privateService, 'applyGatewayResult')
        .mockResolvedValue(payment);

      await privateService.processPayment(
        payment.paymentId,
        makeOrder(),
        costumer,
      );

      expect(applySpy).toHaveBeenCalledWith(manager, payment, response);
    });

    it('recupera pagamento via query quando createPayin falha', async () => {
      const payment = makePayment({ status: PaymentStatus.UNKNOWN });
      const recovered = gatewayResponse({
        trade_status: PaymentStatus.SUCCESS,
      });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.createPayin.mockRejectedValue(new Error('timeout'));
      jest.spyOn(privateService, 'tryQueryPayin').mockResolvedValue(recovered);
      const applySpy = jest
        .spyOn(privateService, 'applyGatewayResult')
        .mockResolvedValue(payment);

      await privateService.processPayment(
        payment.paymentId,
        makeOrder(),
        costumer,
      );

      expect(applySpy).toHaveBeenCalledWith(manager, payment, recovered);
    });

    it('propaga o erro original quando a consulta de recuperação falha', async () => {
      const payment = makePayment({ status: PaymentStatus.UNKNOWN });
      const error = new Error('timeout');
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.createPayin.mockRejectedValue(error);
      jest.spyOn(privateService, 'tryQueryPayin').mockResolvedValue(null);

      await expect(
        privateService.processPayment(payment.paymentId, makeOrder(), costumer),
      ).rejects.toBe(error);
    });
  });

  describe('resolvePayment', () => {
    it('executa retry quando o pagamento não existe', async () => {
      manager.findOne.mockResolvedValue(null);
      const retry = jest.fn().mockResolvedValue(makePayment());

      await privateService.resolvePayment('payment-id', retry);

      expect(retry).toHaveBeenCalledTimes(1);
    });

    it('retorna pagamento que já saiu de CREATING/UNKNOWN', async () => {
      const payment = makePayment({ status: PaymentStatus.SUCCESS });
      manager.findOne.mockResolvedValue(payment);
      const retry = jest.fn();

      await expect(
        privateService.resolvePayment(payment.paymentId, retry),
      ).resolves.toBe(payment);
      expect(pagsmileService.queryPayin).not.toHaveBeenCalled();
      expect(retry).not.toHaveBeenCalled();
    });

    it('aplica resposta encontrada no gateway', async () => {
      const payment = makePayment({ status: PaymentStatus.CREATING });
      const response = gatewayResponse({ trade_status: PaymentStatus.SUCCESS });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(response);
      const applySpy = jest
        .spyOn(privateService, 'applyGatewayResult')
        .mockResolvedValue(payment);
      const retry = jest.fn();

      await privateService.resolvePayment(payment.paymentId, retry);

      expect(applySpy).toHaveBeenCalledWith(manager, payment, response);
      expect(retry).not.toHaveBeenCalled();
    });

    it('expira UNKNOWN não encontrado e executa retry', async () => {
      const payment = makePayment({ status: PaymentStatus.UNKNOWN });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(null);
      const retry = jest.fn().mockResolvedValue(makePayment({ attempt: 2 }));

      await privateService.resolvePayment(payment.paymentId, retry);

      expect(payment.status).toBe(PaymentStatus.EXPIRED);
      expect(manager.update).toHaveBeenCalledWith(
        Order,
        { orderId: payment.orderId, status: expect.anything() },
        { status: PaymentStatus.EXPIRED },
      );
      expect(retry).toHaveBeenCalledTimes(1);
    });

    it('mantém CREATING quando o trade ainda não existe e não executa retry', async () => {
      const payment = makePayment({ status: PaymentStatus.CREATING });
      manager.findOne.mockResolvedValue(payment);
      pagsmileService.queryPayin.mockResolvedValue(null);
      const retry = jest.fn();

      await expect(
        privateService.resolvePayment(payment.paymentId, retry),
      ).resolves.toBe(payment);
      expect(retry).not.toHaveBeenCalled();
    });
  });

  describe('applyGatewayResult', () => {
    it.each([
      [{ code: '10000', msg: 'ok', trade_status: 'SUCCESS' }],
      [{ code: '10000', msg: 'ok', trade_no: 'trade-id' }],
    ])('retorna BadGateway para resposta incompleta', async (response) => {
      await expect(
        privateService.applyGatewayResult(
          manager as unknown as EntityManager,
          makePayment({ status: PaymentStatus.CREATING }),
          response,
        ),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('retorna BadGateway para status inválido', async () => {
      await expect(
        privateService.applyGatewayResult(
          manager as unknown as EntityManager,
          makePayment({ status: PaymentStatus.CREATING }),
          gatewayResponse({ trade_status: 'INVALID' }),
        ),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('aplica SUCCESS e atualiza pedido', async () => {
      const payment = makePayment({
        status: PaymentStatus.PROCESSING,
        paidAt: undefined,
      });
      const response = gatewayResponse({
        trade_status: PaymentStatus.SUCCESS,
        qr_code: 'qr',
        pay_url: 'https://pay',
      });

      await privateService.applyGatewayResult(
        manager as unknown as EntityManager,
        payment,
        response,
      );

      expect(payment.status).toBe(PaymentStatus.SUCCESS);
      expect(payment.paidAt).toBeDefined();
      expect(payment.qrCode).toBe('qr');
      expect(payment.payUrl).toBe('https://pay');
      expect(payment.gatewayResponse).toBe(response);
      expect(manager.update).toHaveBeenCalledWith(
        Order,
        { orderId: payment.orderId },
        { status: PaymentStatus.SUCCESS },
      );
    });

    it('grava dados do gateway sem atualizar o pedido quando o status não muda', async () => {
      const payment = makePayment({
        status: PaymentStatus.PROCESSING,
        qrCode: 'qr-antigo',
      });
      const response = gatewayResponse({
        trade_status: PaymentStatus.PROCESSING,
        pay_url: 'https://pay',
      });

      await privateService.applyGatewayResult(
        manager as unknown as EntityManager,
        payment,
        response,
      );

      expect(payment.qrCode).toBe('qr-antigo');
      expect(payment.payUrl).toBe('https://pay');
      expect(manager.save).toHaveBeenCalledWith(payment);
      expect(manager.update).not.toHaveBeenCalled();
    });
  });

  it('marca pagamento como UNKNOWN', async () => {
    await privateService.markUnknown('payment-id');

    expect(paymentRepository.update).toHaveBeenCalledWith(
      { paymentId: 'payment-id', status: PaymentStatus.CREATING },
      { status: PaymentStatus.UNKNOWN },
    );
  });

  describe('validações auxiliares', () => {
    it('calcula o valor em centavos', () => {
      const order = makeOrder({
        items: [
          { unitPrice: '0.10', product: { price: '0.10' } },
          { unitPrice: undefined, product: { price: '0.20' } },
        ] as Order['items'],
      });

      expect(privateService.orderAmount(order)).toBe('0.30');
    });

    it('retorna BadRequest para valor inválido', () => {
      expect(() =>
        privateService.orderAmount(makeOrder({ items: [] })),
      ).toThrow(BadRequestException);
    });

    it('valida amount e currency da notificação', () => {
      const payment = makePayment();

      expect(() =>
        privateService.assertAmountMatches(payment, {
          trade_status: 'SUCCESS',
          amount: '99.99',
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        privateService.assertAmountMatches(payment, {
          trade_status: 'SUCCESS',
          currency: 'USD',
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        privateService.assertAmountMatches(payment, {
          trade_status: 'SUCCESS',
        }),
      ).not.toThrow();
    });

    it('usa o delay padrão quando a configuração é inválida', () => {
      configService.get.mockReturnValue('invalid');
      expect(privateService.reconcileDelayMs()).toBe(120000);
    });
  });
});
