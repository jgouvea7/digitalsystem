import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Order } from 'src/orders/entities/order.entity';
import { PagsmileService } from './pagsmile.service';

const configValues: Record<string, string> = {
  PAGSMILE_APP_ID: 'app-id',
  PAGSMILE_SECURITY_KEY: 'security-key',
  PAGSMILE_NOTIFY_URL: 'http://localhost/payments/notification',
  PAGSMILE_BASE_URL: 'http://pagsmile.test',
  PAGSMILE_TIMEZONE: 'UTC',
};

const configService = {
  get: jest.fn(
    (key: string, defaultValue?: string) => configValues[key] ?? defaultValue,
  ),
} as unknown as ConfigService;

const order = {
  orderId: 'order-id',
} as Order;

const costumer = {
  userId: 'user-id',
  name: 'Cliente',
  email: 'cliente@example.com',
  document: '12345678909',
  documentType: 'CPF',
} as Costumer;

const originalFetch = global.fetch;
const fetchMock = jest.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('PagsmileService', () => {
  let service: PagsmileService;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock as unknown as typeof fetch;
    service = new PagsmileService(configService);
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe('createPayin', () => {
    it('envia os dados do pedido com Basic Auth e timestamp', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({
          code: '10000',
          msg: 'ok',
          trade_no: 'trade-id',
          trade_status: 'PROCESSING',
        }),
      );

      const result = await service.createPayin(
        order,
        costumer,
        '12.34',
        'out-trade-id',
      );

      expect(result.trade_no).toBe('trade-id');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(String(options.body)) as Record<string, unknown>;

      expect(url).toBe('http://pagsmile.test/trade/pay');
      expect(options.headers).toEqual({
        'Content-Type': 'application/json; charset=UTF-8',
        Authorization: `Basic ${Buffer.from('app-id:security-key').toString('base64')}`,
      });
      expect(body).toEqual(
        expect.objectContaining({
          app_id: 'app-id',
          method: 'PIX',
          out_trade_no: 'out-trade-id',
          notify_url: 'http://localhost/payments/notification',
          order_amount: '12.34',
          order_currency: 'BRL',
          buyer_id: costumer.userId,
        }),
      );
      expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
      expect(body.customer).toEqual({
        name: costumer.name,
        email: costumer.email,
        identify: { type: 'CPF', number: '12345678909' },
      });
    });

    it('retorna ServiceUnavailable quando a configuração obrigatória falta', async () => {
      delete configValues.PAGSMILE_APP_ID;

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(fetchMock).not.toHaveBeenCalled();

      configValues.PAGSMILE_APP_ID = 'app-id';
    });

    it('retorna ServiceUnavailable em falha de rede', async () => {
      fetchMock.mockRejectedValue(new Error('network down'));

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('retorna BadGateway quando a resposta não é JSON', async () => {
      fetchMock.mockResolvedValue(new Response('not-json', { status: 200 }));

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it.each([400, 422])('retorna BadRequest para HTTP %s', async (status) => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          { code: '40002', msg: 'erro', sub_msg: 'dados inválidos' },
          status,
        ),
      );

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([401, 403])(
      'retorna ServiceUnavailable para HTTP %s',
      async (status) => {
        fetchMock.mockResolvedValue(
          jsonResponse({ code: '40001', msg: 'auth' }, status),
        );

        await expect(
          service.createPayin(order, costumer, '12.34', 'out-trade-id'),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
      },
    );

    it('retorna BadGateway para outros erros do gateway', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          { code: '50000', msg: 'erro interno', sub_msg: 'falha' },
          500,
        ),
      );

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('retorna BadGateway quando o código de sucesso não é 10000', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ code: '40002', msg: 'falha' }, 200),
      );

      await expect(
        service.createPayin(order, costumer, '12.34', 'out-trade-id'),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });
  });

  describe('queryPayin', () => {
    it('retorna null quando o trade não existe', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          { code: '40002', sub_code: 'not-exist', msg: 'not found' },
          200,
        ),
      );

      await expect(service.queryPayin('out-trade-id')).resolves.toBeNull();
    });

    it('retorna o pagamento quando encontrado', async () => {
      const payload = {
        code: '10000',
        msg: 'ok',
        trade_no: 'trade-id',
        trade_status: 'SUCCESS',
      };
      fetchMock.mockResolvedValue(jsonResponse(payload));

      await expect(service.queryPayin('out-trade-id')).resolves.toEqual(
        payload,
      );
    });
  });

  describe('verifyNotificationSignature', () => {
    const rawBody = Buffer.from(JSON.stringify({ trade_status: 'SUCCESS' }));
    const signatureFor = (timestamp: number) => {
      const hmac = createHmac('sha256', 'security-key')
        .update(rawBody)
        .digest('hex');
      return `t=${timestamp},v2=${hmac}`;
    };

    it('aceita assinatura válida dentro da janela de tempo', () => {
      const now = Math.floor(Date.now() / 1000);
      expect(
        service.verifyNotificationSignature(signatureFor(now), rawBody),
      ).toBe(true);
    });

    it('rejeita assinatura ausente', () => {
      expect(service.verifyNotificationSignature(undefined, rawBody)).toBe(
        false,
      );
      expect(service.verifyNotificationSignature('t=1,v2=abc', undefined)).toBe(
        false,
      );
    });

    it('rejeita assinatura malformada', () => {
      expect(service.verifyNotificationSignature('invalida', rawBody)).toBe(
        false,
      );
      expect(service.verifyNotificationSignature('t=1,v2=zz', rawBody)).toBe(
        false,
      );
    });

    it('rejeita HMAC incorreto', () => {
      const now = Math.floor(Date.now() / 1000);
      const hmac = createHmac('sha256', 'outra-chave')
        .update(rawBody)
        .digest('hex');

      expect(
        service.verifyNotificationSignature(`t=${now},v2=${hmac}`, rawBody),
      ).toBe(false);
    });

    it('rejeita assinatura fora da janela de 5 minutos', () => {
      const stale = Math.floor(Date.now() / 1000) - 301;
      expect(
        service.verifyNotificationSignature(signatureFor(stale), rawBody),
      ).toBe(false);
    });
  });
});
