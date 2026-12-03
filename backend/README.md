# Digital System API

API NestJS para cadastro de clientes, catálogo de ebooks, pedidos e pagamentos PIX via PagSmile.

## Requisitos

- Node.js 20+
- Docker e Docker Compose
- PostgreSQL 17 (ou o serviço `db` do Compose)

## Execução local

```bash
cp .env.example .env
npm ci
docker compose up -d db
npm run start:dev
```

A API ficará disponível em `http://localhost:3000` e a documentação Swagger em [`/docs`](http://localhost:3000/docs).

No PowerShell, copie o arquivo de ambiente com `Copy-Item .env.example .env`.

## Execução com Docker Compose

O serviço `backend` usa `backend/.env`. Crie esse arquivo a partir de `backend/.env.example` antes de executar:

```bash
docker compose up --build
```

O banco é exposto em `localhost:5432` e a API em `localhost:3000`.

## Fluxo básico

1. `POST /costumers` para cadastrar um cliente.
2. `POST /auth/login` para obter o JWT.
3. `POST /products` com `Authorization: Bearer <token>` para cadastrar um ebook.
4. `POST /orders` com uma lista de `productId` para criar um pedido.
5. `POST /payments` informando o `orderId` para gerar o PIX.
6. O PagSmile chama `POST /payments/notification`; configure `PAGSMILE_NOTIFY_URL` com uma URL pública no ambiente sandbox.

As rotas protegidas exigem JWT. O catálogo de produtos e o cadastro de cliente são públicos. Os detalhes de autenticação, corpos, respostas e códigos HTTP estão no Swagger.

## Testes e qualidade

```bash
npm test -- --runInBand
npm run test:e2e
npm run build
npm run lint
```

Os testes E2E usam PostgreSQL. Configure as variáveis de banco e `NODE_ENV=test` conforme o ambiente de execução.

## Configuração de produção

Não use `synchronize` em produção. O projeto mantém essa opção habilitada apenas quando `NODE_ENV=test`; para produção, use migrations versionadas antes de habilitar o deploy.

Nunca versione `.env`, chaves PagSmile ou o segredo JWT. Use `.env.example` apenas como referência.
