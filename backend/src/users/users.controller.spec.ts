import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from 'src/auth/types/authenticated-user.type';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';

describe('UsersController', () => {
  const usersService = {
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
  } as CreateUserDto;

  let controller: UsersController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('delega a criação para o serviço', async () => {
    usersService.create.mockResolvedValue({ userId: 'user-id' });

    await expect(controller.create(dto)).resolves.toEqual({
      userId: 'user-id',
    });
    expect(usersService.create).toHaveBeenCalledWith(dto);
  });

  it('delega a listagem para o serviço usando o usuário autenticado', async () => {
    usersService.findAll.mockResolvedValue([]);

    await expect(controller.findAll(user)).resolves.toEqual([]);
    expect(usersService.findAll).toHaveBeenCalledWith('user-id');
  });

  it('delega a busca por id para o serviço', async () => {
    usersService.findOne.mockResolvedValue({ userId: 'user-id' });

    await expect(controller.findOne(user, 'user-id')).resolves.toEqual({
      userId: 'user-id',
    });
    expect(usersService.findOne).toHaveBeenCalledWith('user-id', 'user-id');
  });

  it('delega a remoção para o serviço', async () => {
    usersService.remove.mockResolvedValue({ deleted: true });

    await expect(controller.remove(user, 'user-id')).resolves.toEqual({
      deleted: true,
    });
    expect(usersService.remove).toHaveBeenCalledWith('user-id', 'user-id');
  });
});
