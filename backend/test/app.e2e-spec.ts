import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { createHmac } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { PagsmileService } from './../src/payments/pagsmile.service';
import { UserRole } from './../src/users/enums/user-role.enum';

const PASSWORD = 'Senha123!';

describe('Digital System API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let pagsmileService: PagsmileService;

  const server = () => request(app.getHttpServer());

  async function createSession(
    email = 'cliente@example.com',
    document: string | null = '12345678909',
    role: UserRole = UserRole.CUSTOMER,
  ) {
    await server()
      .post('/users')
      .send({
        name: 'Usuário',
        email,
        password: PASSWORD,
        role,
        document,
        documentType: document ? 'CPF' : undefined,
      })
      .expect(201);

    const login = await server()
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201);

    return login.body.accessToken as string;
  }

  async function createSeller(email = 'vendedor@example.com') {
    return createSession(email, '12345678909', UserRole.SELLER);
  }

  async function createProduct(token: string, price = 12.34) {
    const response = await server()
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Produto', price })
      .expect(201);

    return response.body as {
      productId: string;
      price: string;
      sellerId: string;
    };
  }

  async function createOrder(token: string, productId: string) {
    const response = await server()
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId }] })
      .expect(201);

    return response.body as {
      orderId: string;
      status: string;
      items: unknown[];
    };
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    await app.init();

    dataSource = app.get(DataSource);
    pagsmileService = app.get(PagsmileService);
  });

  beforeEach(async () => {
    jest.restoreAllMocks();
    await dataSource.query(
      'TRUNCATE TABLE "payment", "order_item", "order", "product", "users" RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('expõe o health check', async () => {
    await server().get('/').expect(200).expect('Hello World!');
  });

  describe('Autenticação e usuários', () => {
    it('cadastra, autentica e nunca expõe a senha', async () => {
      const created = await server()
        .post('/users')
        .send({
          name: 'Cliente',
          email: 'cliente@example.com',
          password: PASSWORD,
          document: '12345678909',
          documentType: 'CPF',
        })
        .expect(201);

      expect(created.body.userId).toBeDefined();
      expect(created.body.email).toBe('cliente@example.com');
      expect(created.body.role).toBe(UserRole.CUSTOMER);
      expect(created.body.password).toBeUndefined();

      const login = await server()
        .post('/auth/login')
        .send({ email: 'cliente@example.com', password: PASSWORD })
        .expect(201);

      expect(login.body.accessToken).toBeDefined();
      expect(login.body.user.role).toBe(UserRole.CUSTOMER);
      expect(login.body.user.password).toBeUndefined();

      const me = await server()
        .get('/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200);

      expect(me.body).toEqual({
        userId: created.body.userId,
        email: 'cliente@example.com',
        role: UserRole.CUSTOMER,
      });
    });

    it('cadastra um usuário com a role SELLER', async () => {
      const created = await server()
        .post('/users')
        .send({
          name: 'Vendedor',
          email: 'vendedor@example.com',
          password: PASSWORD,
          role: UserRole.SELLER,
        })
        .expect(201);

      expect(created.body.role).toBe(UserRole.SELLER);
    });

    it('rejeita e-mail duplicado, credenciais inválidas e campos ausentes', async () => {
      await server()
        .post('/users')
        .send({
          name: 'Cliente',
          email: 'cliente@example.com',
          password: PASSWORD,
        })
        .expect(201);

      await server()
        .post('/users')
        .send({
          name: 'Outro',
          email: 'cliente@example.com',
          password: PASSWORD,
        })
        .expect(409);

      await server()
        .post('/users')
        .send({
          name: 'Role inválida',
          email: 'role@example.com',
          password: PASSWORD,
          role: 'ADMIN',
        })
        .expect(400);

      await server()
        .post('/auth/login')
        .send({ email: 'cliente@example.com', password: 'senha-errada' })
        .expect(401);

      await server()
        .post('/auth/login')
        .send({ email: 'cliente@example.com' })
        .expect(400);
      await server().get('/auth/me').expect(401);
      await server()
        .get('/auth/me')
        .set('Authorization', 'Bearer token-invalido')
        .expect(401);
    });

    it('não permite acessar dados de outro usuário', async () => {
      const ownerToken = await createSession('dono@example.com');
      const otherToken = await createSession('outro@example.com');

      const owner = await server()
        .get('/users')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      const ownerId = owner.body[0].userId as string;

      await server()
        .get(`/users/${ownerId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);
    });
  });

  describe('Produtos', () => {
    it('exige autenticação e role SELLER para criar', async () => {
      await server()
        .post('/products')
        .send({ name: 'Produto', price: 10 })
        .expect(401);

      const customerToken = await createSession();

      await server()
        .post('/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ name: 'Produto', price: 10 })
        .expect(403);
    });

    it('permite ao seller criar e valida o preço', async () => {
      const sellerToken = await createSeller();

      await server()
        .post('/products')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ name: 'Produto', price: -1 })
        .expect(400);

      const product = await createProduct(sellerToken);

      expect(product.sellerId).toBeDefined();

      await server().get('/products').expect(200);
      await server().get(`/products/${product.productId}`).expect(200);
      await server()
        .get('/products/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });

    it('não permite que um seller remova produto de outro', async () => {
      const sellerToken = await createSeller('vendedor1@example.com');
      const otherSellerToken = await createSeller('vendedor2@example.com');
      const product = await createProduct(sellerToken);

      await server()
        .delete(`/products/${product.productId}`)
        .set('Authorization', `Bearer ${otherSellerToken}`)
        .expect(404);
    });
  });

  describe('Pedidos', () => {
    it('valida itens, produtos e ownership', async () => {
      const sellerToken = await createSeller();
      const token = await createSession();
      const otherToken = await createSession('outro@example.com');

      await server()
        .post('/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [] })
        .expect(400);

      await server()
        .post('/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [{ productId: '00000000-0000-0000-0000-000000000000' }],
        })
        .expect(404);

      const product = await createProduct(sellerToken);
      const order = await createOrder(token, product.productId);

      expect(order.status).toBe('PENDING');
      expect(order.items).toHaveLength(1);

      await server()
        .get(`/orders/${order.orderId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      await server()
        .get('/orders/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('permite que o seller também compre', async () => {
      const sellerToken = await createSeller();
      const product = await createProduct(sellerToken);

      const order = await createOrder(sellerToken, product.productId);

      expect(order.status).toBe('PENDING');
      expect(order.items).toHaveLength(1);
    });
  });

  describe('Pagamentos', () => {
    it('cria pagamento, trata webhook e bloqueia alterações no pedido', async () => {
      const sellerToken = await createSeller();
      const token = await createSession();
      const otherToken = await createSession('outro@example.com');
      const product = await createProduct(sellerToken);
      const order = await createOrder(token, product.productId);

      const createPayin = jest
        .spyOn(pagsmileService, 'createPayin')
        .mockResolvedValue({
          code: '10000',
          msg: 'ok',
          trade_no: 'trade-1',
          trade_status: 'PROCESSING',
          qr_code: 'qr-code',
          qr_code_url: 'https://qr.example.com',
          pay_url: 'https://pay.example.com',
        });
      jest.spyOn(pagsmileService, 'queryPayin').mockResolvedValue(null);

      const created = await server()
        .post('/payments')
        .set('Authorization', `Bearer ${token}`)
        .send({ orderId: order.orderId })
        .expect(201);

      expect(createPayin).toHaveBeenCalledTimes(1);
      expect(created.body).toMatchObject({
        orderId: order.orderId,
        tradeNo: 'trade-1',
        status: 'PROCESSING',
        qrCode: 'qr-code',
        payUrl: 'https://pay.example.com',
      });

      const repeated = await server()
        .post('/payments')
        .set('Authorization', `Bearer ${token}`)
        .send({ orderId: order.orderId })
        .expect(201);

      expect(repeated.body.paymentId).toBe(created.body.paymentId);
      expect(createPayin).toHaveBeenCalledTimes(1);

      await server()
        .get(`/payments/${created.body.paymentId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await server()
        .get(`/payments/${created.body.paymentId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      const payload = {
        trade_no: 'trade-1',
        out_trade_no: order.orderId,
        trade_status: 'SUCCESS',
        amount: '12.34',
        currency: 'BRL',
      };
      const rawBody = JSON.stringify(payload);
      const signature = (timestamp: number) => {
        const hmac = createHmac(
          'sha256',
          process.env.PAGSMILE_SECURITY_KEY ?? '',
        )
          .update(rawBody)
          .digest('hex');
        return `t=${timestamp},v2=${hmac}`;
      };

      await server()
        .post('/payments/notification')
        .set('Content-Type', 'application/json')
        .set('Pagsmile-Signature', 't=1,v2=invalida')
        .send(rawBody)
        .expect(401);

      await server()
        .post('/payments/notification')
        .set('Content-Type', 'application/json')
        .set('Pagsmile-Signature', signature(Math.floor(Date.now() / 1000)))
        .send(rawBody)
        .expect(200)
        .expect('success');

      const payment = await server()
        .get(`/payments/${created.body.paymentId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(payment.body.status).toBe('SUCCESS');
      expect(payment.body.paidAt).toBeTruthy();

      const paidOrder = await server()
        .get(`/orders/${order.orderId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(paidOrder.body.status).toBe('SUCCESS');

      await server()
        .patch(`/orders/${order.orderId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ productId: product.productId }] })
        .expect(409);

      await server()
        .delete(`/orders/${order.orderId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(409);

      await server()
        .delete(`/products/${product.productId}`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .expect(409);

      await server()
        .delete('/users/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('recusa pagamento para usuário sem documento', async () => {
      const sellerToken = await createSeller();
      const token = await createSession('sem-documento@example.com', null);
      const product = await createProduct(sellerToken);
      const order = await createOrder(token, product.productId);

      jest.spyOn(pagsmileService, 'createPayin');

      await server()
        .post('/payments')
        .set('Authorization', `Bearer ${token}`)
        .send({ orderId: order.orderId })
        .expect(400);

      expect(pagsmileService.createPayin).not.toHaveBeenCalled();
    });
  });

  describe('Remoção em cascata controlada', () => {
    it('remove pedido, produto e usuário quando não há pagamento', async () => {
      const sellerToken = await createSeller();
      const token = await createSession();
      const product = await createProduct(sellerToken);
      const order = await createOrder(token, product.productId);

      const me = await server()
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await server()
        .delete(`/users/${me.body.userId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(409);

      await server()
        .delete(`/orders/${order.orderId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await server()
        .delete(`/products/${product.productId}`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .expect(200);

      await server()
        .delete(`/users/${me.body.userId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    });
  });
});
