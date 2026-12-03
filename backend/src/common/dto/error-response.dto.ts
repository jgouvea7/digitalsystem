import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400, description: 'Código HTTP do erro' })
  statusCode!: number;

  @ApiProperty({
    example: 'Mensagem de erro',
    description: 'Mensagem ou lista de mensagens de erro',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiProperty({
    example: 'Bad Request',
    description: 'Descrição curta do erro',
  })
  error!: string;
}
