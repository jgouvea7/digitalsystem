import {
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Body,
  UseInterceptors,
} from '@nestjs/common';
import {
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
import { Public } from '../auth/decorators/public.decorator';
import { CostumersService } from './costumers.service';
import { CostumerResponseDto } from './dto/costumer-response.dto';
import { CreateCostumerDto } from './dto/create-costumer.dto';

@ApiTags('Costumers')
@UseInterceptors(ClassSerializerInterceptor)
@Controller('costumers')
export class CostumersController {
  constructor(private readonly costumersService: CostumersService) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Cadastra um cliente' })
  @ApiCreatedResponse({ type: CostumerResponseDto })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'E-mail já cadastrado',
  })
  create(@Body() createCostumerDto: CreateCostumerDto) {
    return this.costumersService.create(createCostumerDto);
  }

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lista o cliente autenticado' })
  @ApiOkResponse({ type: [CostumerResponseDto] })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.costumersService.findAll(user.userId);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Busca um cliente pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do usuário (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: CostumerResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Cliente não encontrado',
  })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.costumersService.findOne(id, user.userId);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove um cliente sem pedidos' })
  @ApiParam({ name: 'id', description: 'ID do usuário (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: DeleteResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Cliente não encontrado',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Cliente possui pedidos',
  })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.costumersService.remove(id, user.userId);
  }
}
