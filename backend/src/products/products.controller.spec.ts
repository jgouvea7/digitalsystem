import { Test, TestingModule } from '@nestjs/testing';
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

  it('delega a criação para o serviço', async () => {
    productsService.create.mockResolvedValue({ productId: 'product-id' });

    await expect(controller.create(dto)).resolves.toEqual({
      productId: 'product-id',
    });
    expect(productsService.create).toHaveBeenCalledWith(dto);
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

  it('delega a remoção para o serviço', async () => {
    productsService.remove.mockResolvedValue({ deleted: true });

    await expect(controller.remove('product-id')).resolves.toEqual({
      deleted: true,
    });
    expect(productsService.remove).toHaveBeenCalledWith('product-id');
  });
});
