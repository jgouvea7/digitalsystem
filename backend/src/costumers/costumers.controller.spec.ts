import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { CostumersController } from './costumers.controller';
import { CostumersService } from './costumers.service';
import { CreateCostumerDto } from './dto/create-costumer.dto';

describe('CostumersController', () => {
  const costumersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };

  const user = { userId: 'user-id' } as AuthenticatedUser;
  const dto = {
    name: 'Cliente',
    email: 'cliente@example.com',
    password: 'secret123',
  } as CreateCostumerDto;

  let controller: CostumersController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CostumersController],
      providers: [{ provide: CostumersService, useValue: costumersService }],
    }).compile();

    controller = module.get<CostumersController>(CostumersController);
  });

  it('delega a criação para o serviço', async () => {
    costumersService.create.mockResolvedValue({ userId: 'user-id' });

    await expect(controller.create(dto)).resolves.toEqual({
      userId: 'user-id',
    });
    expect(costumersService.create).toHaveBeenCalledWith(dto);
  });

  it('delega a listagem para o serviço usando o usuário autenticado', async () => {
    costumersService.findAll.mockResolvedValue([]);

    await expect(controller.findAll(user)).resolves.toEqual([]);
    expect(costumersService.findAll).toHaveBeenCalledWith('user-id');
  });

  it('delega a busca por id para o serviço', async () => {
    costumersService.findOne.mockResolvedValue({ userId: 'user-id' });

    await expect(controller.findOne(user, 'user-id')).resolves.toEqual({
      userId: 'user-id',
    });
    expect(costumersService.findOne).toHaveBeenCalledWith('user-id', 'user-id');
  });

  it('delega a remoção para o serviço', async () => {
    costumersService.remove.mockResolvedValue({ deleted: true });

    await expect(controller.remove(user, 'user-id')).resolves.toEqual({
      deleted: true,
    });
    expect(costumersService.remove).toHaveBeenCalledWith('user-id', 'user-id');
  });
});
