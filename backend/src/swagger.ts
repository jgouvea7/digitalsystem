import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Digital System API')
    .setDescription('API de usuários, produtos, pedidos e pagamentos PagSmile.')
    .setVersion('1.0')
    .addTag('Health', 'Verificação de disponibilidade')
    .addTag('Auth', 'Autenticação e usuário autenticado')
    .addTag('Users', 'Cadastro e consulta de usuários com roles')
    .addTag('Products', 'Catálogo de produtos')
    .addTag('Orders', 'Pedidos')
    .addTag('Payments', 'Pagamentos e webhook PagSmile')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'Digital System API',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });
}
