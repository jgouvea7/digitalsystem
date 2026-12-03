import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Order } from 'src/orders/entities/order.entity';

export interface PagsmilePayin {
  code: string;
  msg: string;
  sub_code?: string;
  sub_msg?: string;
  trade_no?: string;
  out_trade_no?: string;
  trade_status?: string;
  qr_code?: string;
  qr_code_url?: string;
  qr_code_img?: string;
  pay_url?: string;
}

@Injectable()
export class PagsmileService {
  private readonly logger = new Logger(PagsmileService.name);

  constructor(private readonly configService: ConfigService) {}

  async createPayin(
    order: Order,
    costumer: Costumer,
    amount: string,
    outTradeNo: string,
  ) {
    return this.request('/trade/pay', {
      app_id: this.appId,
      method: 'PIX',
      out_trade_no: outTradeNo,
      notify_url: this.notifyUrl,
      timestamp: this.timestamp(),
      subject: `Pedido ${order.orderId}`,
      content: 'Compra de ebooks',
      order_amount: amount,
      order_currency: 'BRL',
      buyer_id: costumer.userId,
      customer: {
        name: costumer.name,
        email: costumer.email,
        identify: {
          type: costumer.documentType,
          number: costumer.document,
        },
      },
    });
  }

  async queryPayin(outTradeNo: string) {
    return this.request(
      '/trade/query',
      {
        app_id: this.appId,
        timestamp: this.timestamp(),
        out_trade_no: outTradeNo,
      },
      true,
    );
  }

  verifyNotificationSignature(
    signature: string | undefined,
    rawBody: Buffer | undefined,
  ) {
    if (!signature || !rawBody) {
      return false;
    }

    const parts = signature.split(',').map((part) => part.trim());
    const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
    const received = parts.find((part) => part.startsWith('v2='))?.slice(3);

    if (!timestamp || !received) {
      return false;
    }

    const expected = createHmac('sha256', this.securityKey)
      .update(rawBody)
      .digest('hex');

    const receivedBuffer = Buffer.from(received, 'hex');
    const expectedBuffer = Buffer.from(expected, 'hex');

    if (receivedBuffer.length !== expectedBuffer.length) {
      return false;
    }

    if (!timingSafeEqual(receivedBuffer, expectedBuffer)) {
      return false;
    }

    const now = Math.floor(Date.now() / 1000);

    return Math.abs(now - Number(timestamp)) <= 300;
  }

  private async request(
    path: string,
    body: Record<string, unknown>,
    allowNotExist?: false,
  ): Promise<PagsmilePayin>;
  private async request(
    path: string,
    body: Record<string, unknown>,
    allowNotExist: true,
  ): Promise<PagsmilePayin | null>;
  private async request(
    path: string,
    body: Record<string, unknown>,
    allowNotExist = false,
  ): Promise<PagsmilePayin | null> {
    const authorization = Buffer.from(
      `${this.appId}:${this.securityKey}`,
    ).toString('base64');

    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          Authorization: `Basic ${authorization}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      this.logger.error(
        `Falha ao conectar no PagSmile (${path}): ${this.errorMessage(error)}`,
      );
      throw new ServiceUnavailableException('Falha ao conectar no PagSmile');
    }

    let data: PagsmilePayin;

    try {
      data = (await response.json()) as PagsmilePayin;
    } catch {
      throw new BadGatewayException('Resposta inválida do PagSmile');
    }

    if (!response.ok || data.code !== '10000') {
      this.logger.warn(
        `PagSmile ${path} retornou HTTP ${response.status} code=${data.code} sub_code=${data.sub_code ?? '-'}`,
      );

      if (allowNotExist && data.sub_code === 'not-exist') {
        return null;
      }

      if (response.status === 400 || response.status === 422) {
        throw new BadRequestException(
          data.sub_msg ?? data.msg ?? 'Requisição inválida ao PagSmile',
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new ServiceUnavailableException(
          'Falha de autenticação no PagSmile',
        );
      }

      throw new BadGatewayException(
        data.sub_msg ?? data.msg ?? 'Erro no PagSmile',
      );
    }

    return data;
  }

  private errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }

  private get appId() {
    const appId = this.configService.get<string>('PAGSMILE_APP_ID');

    if (!appId) {
      throw new ServiceUnavailableException('PAGSMILE_APP_ID não configurado');
    }

    return appId;
  }

  private get securityKey() {
    const securityKey = this.configService.get<string>('PAGSMILE_SECURITY_KEY');

    if (!securityKey) {
      throw new ServiceUnavailableException(
        'PAGSMILE_SECURITY_KEY não configurado',
      );
    }

    return securityKey;
  }

  private get baseUrl() {
    return this.configService.get<string>(
      'PAGSMILE_BASE_URL',
      'https://gateway-test.pagsmile.com',
    );
  }

  private get notifyUrl() {
    const notifyUrl = this.configService.get<string>('PAGSMILE_NOTIFY_URL');

    if (!notifyUrl) {
      throw new ServiceUnavailableException(
        'PAGSMILE_NOTIFY_URL não configurado',
      );
    }

    return notifyUrl;
  }

  private timestamp() {
    const timeZone = this.configService.get<string>(
      'PAGSMILE_TIMEZONE',
      'America/Sao_Paulo',
    );
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());

    const value = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? '00';

    return `${value('year')}-${value('month')}-${value('day')} ${value('hour')}:${value('minute')}:${value('second')}`;
  }
}
