import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PAGSMILE_STATUSES } from '../payment-status';

export class PagsmileNotificationDto {
  @ApiPropertyOptional({ example: '2026120321165500478' })
  trade_no?: string;

  @ApiPropertyOptional({ example: '17cb4fe3-679b-4373-bf6b-a014e2986032' })
  out_trade_no?: string;

  @ApiProperty({ example: 'SUCCESS', enum: PAGSMILE_STATUSES })
  trade_status!: string;

  @ApiPropertyOptional({ example: '12.34' })
  amount?: string | number;

  @ApiPropertyOptional({ example: '12.34' })
  order_amount?: string | number;

  @ApiPropertyOptional({ example: 'BRL' })
  currency?: string;

  @ApiPropertyOptional({ example: 'BRL' })
  order_currency?: string;
}
