# Digital System API

API REST para usuários, catálogo de ebooks, pedidos e pagamentos PIX.

## Objetivo

Disponibilizar o fluxo de uma loja digital: cadastro e autenticação, gerenciamento de ebooks, criação de pedidos e pagamentos.

## Tecnologias e arquitetura

- NestJS 11
- PostgreSQL 17
- TypeORM
- JWT e bcrypt
- PagSmile para PIX
- Swagger
- Jest, Supertest e ts-jest
- Docker Compose

A aplicação é modular por domínio: Auth, Users, Products, Orders e Payments. Controllers recebem requisições, DTOs definem e validam contratos, services concentram regras e entities representam a persistência.

## Usuários e permissões

Todo cadastro é um `User` com uma `role`:

- `CUSTOMER`: visualiza o catálogo e realiza pedidos/pagamentos.
- `SELLER`: publica e remove os próprios produtos, e também pode comprar.

A role é escolhida em `POST /users` (padrão `CUSTOMER`). Apenas `SELLER` pode criar (`POST /products`) ou remover (`DELETE /products/:id`) produtos, e cada seller só remove produtos que criou.

## Instalação e execução local

Na pasta `backend`, instale dependências, copie `.env.example` para `.env` e execute `npm run start:dev`. No PowerShell, use `Copy-Item .env.example .env`.

Para iniciar o banco pela raiz do projeto, execute `docker compose up -d db`.

A API ficará em `http://localhost:3000`.

## Docker Compose

Crie `backend/.env` a partir de `backend/.env.example` e execute `docker compose up --build` na raiz. A API ficará em `localhost:3000` e o PostgreSQL em `localhost:5432`.

## Banco de dados

O padrão é PostgreSQL em `localhost:5432`, banco `digitalsystem`, usuário `postgres` e senha `postgres`. Esses valores podem ser substituídos no `.env`. Testes E2E usam `digitalsystem_test`.

Ao atualizar uma base existente criada antes da separação `Costumer`/`User`, renomeie a tabela antes de subir a aplicação para preservar os dados: `ALTER TABLE "costumer" RENAME TO "users";`. O TypeORM então adiciona a coluna `role` (padrão `CUSTOMER`) e `product.sellerId`.

## Variáveis de ambiente

O `.env.example` contém exemplos sem segredos. Configure `NODE_ENV`, `PORT`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PAGSMILE_APP_ID`, `PAGSMILE_SECURITY_KEY`, `PAGSMILE_BASE_URL`, `PAGSMILE_NOTIFY_URL`, `PAGSMILE_TIMEZONE` e `PAGSMILE_RECONCILE_DELAY_MS`. Nunca versione `.env`, chaves PagSmile ou o segredo JWT.

## Integração de pagamentos

A integração escolhida é o PagSmile por questão de praticidade na documentação. Utilizando PIX:

1. O usuário faz login em `POST /auth/login` e recebe JWT.
2. Um pedido é criado em `POST /orders` com os `productId` dos ebooks.
3. `POST /payments` reserva a tentativa, calcula o valor pelo preço registrado e chama o pay-in PagSmile.
4. A API retorna QR Code e URL de pagamento.
5. O gateway chama `POST /payments/notification`.
6. O webhook valida HMAC, identificadores, valor, moeda e transição de status.
7. Uma tarefa periódica reconcilia pagamentos pendentes.

O fluxo possui proteção contra duplicidade, locks transacionais, idempotência de notificações e recuperação de respostas perdidas.

## Swagger

Com a API em execução, acesse [Swagger UI](http://localhost:3000/docs). O JSON OpenAPI está em [docs-json](http://localhost:3000/docs-json).

Para testar rotas protegidas, crie um usuário em `POST /users` (com `role: "SELLER"` se for publicar produtos), faça login, copie o `accessToken`, clique em `Authorize` e informe `Bearer <token>`.

## Testes

Execute `npm test -- --runInBand`, `npm run test:e2e -- --runInBand`, `npm run build` e `npm run lint`. Os E2E precisam de PostgreSQL acessível e criam `digitalsystem_test` no setup.

## Uso de inteligência artificial

Foi utilizado o DeepSeek para apoio no desenvolvimento, testes e aceleração na entrega, e o Codex para analisar o projeto, indetificar lacunas de validação, segurança, sugerir melhorias, revisar contratos e organizar o README.