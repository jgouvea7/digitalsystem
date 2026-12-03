import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { DeleteResponseDto } from 'src/common/dto/delete-response.dto';
import { ErrorResponseDto } from 'src/common/dto/error-response.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Cria um pedido para o cliente autenticado' })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Pedido sem itens',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Cliente ou produto não encontrado',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() createOrderDto: CreateOrderDto,
  ) {
    return this.ordersService.create(user.userId, createOrderDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista os pedidos do cliente autenticado' })
  @ApiOkResponse({ type: [OrderResponseDto] })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findAll(user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca um pedido pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do pedido (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Pedido não encontrado',
  })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.findOne(id, user.userId);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Atualiza os itens de um pedido sem pagamento bloqueante',
  })
  @ApiParam({ name: 'id', description: 'ID do pedido (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Pedido sem itens',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Pedido ou produto não encontrado',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Pedido possui pagamento em andamento ou concluído',
  })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateOrderDto: UpdateOrderDto,
  ) {
    return this.ordersService.update(id, user.userId, updateOrderDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove um pedido sem pagamentos' })
  @ApiParam({ name: 'id', description: 'ID do pedido (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: DeleteResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Pedido não encontrado',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Pedido possui pagamento',
  })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.remove(id, user.userId);
  }
}
