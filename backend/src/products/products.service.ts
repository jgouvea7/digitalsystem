import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import { QueryFailedError, Repository } from 'typeorm';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async create(productDto: CreateProductDto, sellerId?: string) {
    const price = this.parsePrice(productDto.price);

    return await this.productRepository.save({
      name: productDto.name,
      price: price.toFixed(2),
      ...(sellerId ? { sellerId } : {}),
    });
  }

  findAll() {
    return this.productRepository.find();
  }

  async findOne(id: string) {
    const product = await this.productRepository.findOne({
      where: { productId: id },
    });

    if (!product) {
      throw new NotFoundException('Produto não encontrado');
    }

    return product;
  }

  async remove(id: string, requesterId?: string) {
    const product = await this.findOne(id);

    if (product.sellerId && requesterId && product.sellerId !== requesterId) {
      throw new NotFoundException('Produto não encontrado');
    }

    try {
      return await this.productRepository.delete(product.productId);
    } catch (error) {
      if (this.isForeignKeyError(error)) {
        throw new ConflictException('Produto possui pedidos vinculados');
      }

      throw error;
    }
  }

  private isForeignKeyError(error: unknown) {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as { code?: string } | undefined;

    return driverError?.code === '23503';
  }

  private parsePrice(value: number): number {
    const price = Number(value);

    if (!Number.isFinite(price) || price < 0) {
      throw new BadRequestException('Preço invalido');
    }

    return price;
  }
}
