import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '../payment-status';

const paymentStatuses = Object.values(PaymentStatus);

export class PaymentResponseDto {
  @ApiProperty({
    example: '9114c735-1e0d-4d10-976f-715a17566ee1',
    format: 'uuid',
  })
  paymentId!: string;

  @ApiPropertyOptional({ example: '2026120321165500478' })
  tradeNo?: string;

  @ApiProperty({ example: '17cb4fe3-679b-4373-bf6b-a014e2986032' })
  outTradeNo!: string;

  @ApiProperty({
    example: '17cb4fe3-679b-4373-bf6b-a014e2986032',
    format: 'uuid',
  })
  orderId!: string;

  @ApiProperty({ example: 1 })
  attempt!: number;

  @ApiProperty({
    example: '128.34',
    description: 'Valor com duas casas decimais',
  })
  amount!: string;

  @ApiProperty({ example: 'PIX' })
  method!: string;

  @ApiProperty({ example: 'PROCESSING', enum: paymentStatuses })
  status!: string;

  @ApiPropertyOptional({ example: '00020126...' })
  qrCode?: string;

  @ApiPropertyOptional({ example: 'https://example.com/qrcode.png' })
  qrCodeUrl?: string;

  @ApiPropertyOptional({ example: 'data:image/png;base64,...' })
  qrCodeImg?: string;

  @ApiPropertyOptional({ example: 'https://example.com/pay' })
  payUrl?: string;

  @ApiPropertyOptional({
    type: Object,
    description: 'Resposta bruta do gateway PagSmile',
  })
  gatewayResponse?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: Object,
    description: 'Notificação bruta recebida do PagSmile',
  })
  notificationRaw?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: '2026-12-03T18:00:00.000Z',
    format: 'date-time',
  })
  paidAt?: Date;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-03T18:00:00.000Z', format: 'date-time' })
  updatedAt!: Date;
}
