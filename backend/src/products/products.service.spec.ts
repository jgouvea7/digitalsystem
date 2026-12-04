import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const productRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  } as unknown as Repository<Product>;

  const product = {
    productId: 'product-id',
    name: 'Camiseta',
    price: '12.34',
  } as Product;

  let service: ProductsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ProductsService(productRepository);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'retorna BadRequest para preço inválido (%s)',
    async (price) => {
      await expect(
        service.create({ name: 'Produto', price }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('normaliza o preço com duas casas decimais', async () => {
    (productRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    const result = await service.create({ name: 'Produto', price: 12.3 });

    expect(productRepository.save).toHaveBeenCalledWith({
      name: 'Produto',
      price: '12.30',
    });
    expect(result.price).toBe('12.30');
  });

  it('aceita preço zero', async () => {
    (productRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    await expect(service.create({ name: 'Grátis', price: 0 })).resolves.toEqual(
      {
        name: 'Grátis',
        price: '0.00',
      },
    );
  });

  it('registra o seller que criou o produto', async () => {
    (productRepository.save as jest.Mock).mockImplementation((data) =>
      Promise.resolve(data),
    );

    await service.create({ name: 'Produto', price: 10 }, 'seller-id');

    expect(productRepository.save).toHaveBeenCalledWith({
      name: 'Produto',
      price: '10.00',
      sellerId: 'seller-id',
    });
  });

  it('retorna NotFound ao buscar produto inexistente', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('remove produto existente', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue(product);
    (productRepository.delete as jest.Mock).mockResolvedValue({ affected: 1 });

    await service.remove(product.productId);

    expect(productRepository.delete).toHaveBeenCalledWith(product.productId);
  });

  it('retorna Conflict quando o produto possui pedidos', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue(product);
    (productRepository.delete as jest.Mock).mockRejectedValue(
      new QueryFailedError('DELETE', [], { code: '23503' }),
    );

    await expect(service.remove(product.productId)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('repropaga erros que não são de chave estrangeira', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue(product);
    const error = new Error('falha inesperada');
    (productRepository.delete as jest.Mock).mockRejectedValue(error);

    await expect(service.remove(product.productId)).rejects.toBe(error);
  });

  it('impede que um seller remova produto de outro', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue({
      ...product,
      sellerId: 'outro-seller',
    });

    await expect(
      service.remove(product.productId, 'seller-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(productRepository.delete).not.toHaveBeenCalled();
  });

  it('permite que o seller remova o próprio produto', async () => {
    (productRepository.findOne as jest.Mock).mockResolvedValue({
      ...product,
      sellerId: 'seller-id',
    });
    (productRepository.delete as jest.Mock).mockResolvedValue({ affected: 1 });

    await service.remove(product.productId, 'seller-id');

    expect(productRepository.delete).toHaveBeenCalledWith(product.productId);
  });
});
