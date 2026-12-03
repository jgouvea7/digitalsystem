import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { ErrorResponseDto } from 'src/common/dto/error-response.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PagsmileNotificationDto } from './dto/pagsmile-notification.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cria um pagamento PagSmile para um pedido' })
  @ApiCreatedResponse({ type: PaymentResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Cliente sem documento ou valor inválido',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Cliente ou pedido não encontrado',
  })
  @ApiTooManyRequestsResponse({
    type: ErrorResponseDto,
    description: 'Limite de 10 requisições por minuto',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() createPaymentDto: CreatePaymentDto,
  ) {
    return this.paymentsService.create(user.userId, createPaymentDto);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Busca um pagamento pelo ID' })
  @ApiParam({
    name: 'id',
    description: 'ID do pagamento (UUID)',
    format: 'uuid',
  })
  @ApiOkResponse({ type: PaymentResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Pagamento ou pedido não encontrado',
  })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.paymentsService.findOne(id, user.userId);
  }

  @Public()
  @HttpCode(200)
  @Post('notification')
  @ApiOperation({ summary: 'Recebe notificações de pagamento do PagSmile' })
  @ApiHeader({
    name: 'Pagsmile-Signature',
    description: 'Assinatura no formato t=<timestamp>,v2=<hmac sha256 hex>',
    required: true,
  })
  @ApiOkResponse({
    description: 'Notificação processada',
    schema: { type: 'string', example: 'success' },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Notificação inválida',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Assinatura inválida',
  })
  notification(
    @Headers('pagsmile-signature') signature: string,
    @Req() request: RawBodyRequest<Request>,
    @Body() body: PagsmileNotificationDto,
  ) {
    return this.paymentsService.handleNotification(
      signature,
      request.rawBody,
      body,
    );
  }
}
