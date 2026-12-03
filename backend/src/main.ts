import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const config = new DocumentBuilder()
    .setTitle('Digital System API')
    .setDescription('API de clientes, produtos, pedidos e pagamentos PagSmile.')
    .setVersion('1.0')
    .addTag('Health', 'Verificação de disponibilidade')
    .addTag('Auth', 'Autenticação e usuário autenticado')
    .addTag('Costumers', 'Cadastro e consulta de clientes')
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

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
