import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Costumer } from 'src/costumers/entities/costumer.entity';
import { Repository } from 'typeorm';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Costumer)
    private readonly costumerRepository: Repository<Costumer>,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto) {
    if (!loginDto.email || !loginDto.password) {
      throw new BadRequestException('E-mail e senha são obrigatórios');
    }

    const costumer = await this.costumerRepository.findOne({
      where: { email: loginDto.email },
    });

    if (!costumer) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    const validPassword = await bcrypt.compare(
      loginDto.password,
      costumer.password,
    );

    if (!validPassword) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: costumer.userId,
      email: costumer.email,
    });

    return {
      accessToken,
      user: {
        userId: costumer.userId,
        name: costumer.name,
        email: costumer.email,
      },
    };
  }
}
