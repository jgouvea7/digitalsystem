import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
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
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@UseGuards(RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Roles(UserRole.SELLER)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cadastra um produto (somente SELLER)' })
  @ApiCreatedResponse({ type: ProductResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'Usuário sem a role SELLER',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() createProductDto: CreateProductDto,
  ) {
    return this.productsService.create(createProductDto, user.userId);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lista todos os produtos' })
  @ApiOkResponse({ type: [ProductResponseDto] })
  findAll() {
    return this.productsService.findAll();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Busca um produto pelo ID' })
  @ApiParam({ name: 'id', description: 'ID do produto (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Produto não encontrado',
  })
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Roles(UserRole.SELLER)
  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove um produto do próprio seller' })
  @ApiParam({ name: 'id', description: 'ID do produto (UUID)', format: 'uuid' })
  @ApiOkResponse({ type: DeleteResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token ausente ou inválido',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'Usuário sem a role SELLER',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Produto não encontrado',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Produto possui pedidos vinculados',
  })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.productsService.remove(id, user.userId);
  }
}
