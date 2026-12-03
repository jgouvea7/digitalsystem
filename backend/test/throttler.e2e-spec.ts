import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

const EMAIL = 'throttle@example.com';
const PASSWORD = 'Senha123!';

describe('Rate limit (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  const server = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    await app.init();

    await server()
      .post('/costumers')
      .send({
        name: 'Throttle',
        email: EMAIL,
        password: PASSWORD,
        document: '12345678909',
        documentType: 'CPF',
      })
      .expect(201);

    const login = await server()
      .post('/auth/login')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(201);

    token = login.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloqueia a 11ª criação de pagamento no mesmo minuto', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await server()
        .post('/payments')
        .set('Authorization', `Bearer ${token}`)
        .send({ orderId: '00000000-0000-0000-0000-000000000000' })
        .expect(404);
    }

    await server()
      .post('/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId: '00000000-0000-0000-0000-000000000000' })
      .expect(429);
  });
});
