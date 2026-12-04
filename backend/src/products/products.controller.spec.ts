import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { UserRole } from 'src/users/enums/user-role.enum';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

describe('ProductsController', () => {
  const productsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };

  const user = {
    userId: 'user-id',
    email: 'seller@example.com',
    role: UserRole.SELLER,
  } as AuthenticatedUser;

  const dto = {
    name: 'Produto',
    price: '10.00',
    description: 'Descrição',
  } as CreateProductDto;

  let controller: ProductsController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [{ provide: ProductsService, useValue: productsService }],
    }).compile();

    controller = module.get<ProductsController>(ProductsController);
  });

  it('delega a criação para o serviço com o seller autenticado', async () => {
    productsService.create.mockResolvedValue({ productId: 'product-id' });

    await expect(controller.create(user, dto)).resolves.toEqual({
      productId: 'product-id',
    });
    expect(productsService.create).toHaveBeenCalledWith(dto, 'user-id');
  });

  it('delega a listagem para o serviço', async () => {
    productsService.findAll.mockResolvedValue([]);

    await expect(controller.findAll()).resolves.toEqual([]);
    expect(productsService.findAll).toHaveBeenCalledWith();
  });

  it('delega a busca por id para o serviço', async () => {
    productsService.findOne.mockResolvedValue({ productId: 'product-id' });

    await expect(controller.findOne('product-id')).resolves.toEqual({
      productId: 'product-id',
    });
    expect(productsService.findOne).toHaveBeenCalledWith('product-id');
  });

  it('delega a remoção para o serviço com o seller autenticado', async () => {
    productsService.remove.mockResolvedValue({ deleted: true });

    await expect(controller.remove(user, 'product-id')).resolves.toEqual({
      deleted: true,
    });
    expect(productsService.remove).toHaveBeenCalledWith(
      'product-id',
      'user-id',
    );
  });
});
