# SisEve — Back-end (v1.1.0)

API REST do **Sistema de Gerenciamento de Eventos Academicos do IFCE — Campus Cedro**.

## Tecnologias
- Node.js 18+ & Express 5
- PostgreSQL (biblioteca pg com pool e transacoes)
- Autenticacao JWT Bearer + Refresh Token com rotacao e suporte opcional a cookies HttpOnly
- Validacao com Zod 4, Rate Limiting (express-rate-limit), Helmet, CORS, Multer, Nodemailer e PDFKit
- Testes com Vitest + Supertest

## Configuracao e Execucao

~~~bash
cp .env.example .env
npm install
```

## Variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
PORT=3000

DATABASE_URL=sua_string_de_conexao_postgresql

JWT_SECRET=seu_segredo_jwt
JWT_EXPIRES_IN=2h

ADMIN_CODE=codigo_de_cadastro_admin

CORS_ORIGIN=http://localhost:8081
```

| Variável | Descrição |
|---|---|
| `PORT` | Porta utilizada pelo servidor. |
| `DATABASE_URL` | String de conexão com o PostgreSQL. |
| `JWT_SECRET` | Chave utilizada para assinar os tokens JWT. |
| `JWT_EXPIRES_IN` | Tempo de validade dos tokens. |
| `ADMIN_CODE` | Código exigido no cadastro de administradores. |
| `CORS_ORIGIN` | Origens autorizadas a acessar a API. |

## Banco de dados

O SisEve utiliza PostgreSQL para armazenamento dos dados.

A conexão é configurada em:

```text
src/config/db.js
```

A estrutura do banco deve ser criada previamente. As tabelas utilizadas pela aplicação incluem:

- `Usuarios`
- `tipo_usuario`
- `Evento`
- `gerencia_evento`
- `Atividades`
- `Inscricao`
- `atividade_presenca`
- `Certificado`

Os nomes e identificadores das tabelas respeitam a estrutura utilizada nas consultas SQL do projeto.

## Executando a aplicação

Inicie o servidor:

```bash
npm start
```

Durante o desenvolvimento, utilize:

```bash
npm run dev
~~~

## Migracoes do Banco de Dados
Execute npm run migrate para aplicar de forma idempotente todas as migracoes em migrations/ (registradas na tabela schema_migrations):
1. 001_initial_schema.sql — schema base do SisEve.
2. 002_security_and_constraints.sql — indices unicos (CPF, gerencia_evento, inscricao ativa, presenca, certificado), organizadorId em Evento e campos de perfil/evento.
3. 003_auth_sessions_and_otp.sql — tabelas email_verifications, password_resets e user_sessions.
4. 004_activities_notifications_support_audit.sql — tabelas inscricao_atividades, notificacoes, preferencias_notificacao, suporte_chamados e audit_logs.

URL base:

```text
http://localhost:3000/api
```

## Autenticação e autorização

A autenticação utiliza JSON Web Tokens (JWT).

Após realizar o login, a API retorna um token que deve ser enviado nas requisições protegidas utilizando o cabeçalho:

```http
Authorization: Bearer SEU_TOKEN
```

### Perfis de acesso

O projeto centraliza os perfis de autorização em `src/constants/roles.js`.

| Perfil | Identificador |
|---|---|
| Administrador | `admin` |
| Organizador | `organizador` |
| Aluno | `aluno` |

O controle de acesso é realizado por middlewares, permitindo restringir operações de acordo com o perfil do usuário autenticado.

## Endpoints

Todas as rotas utilizam o prefixo `/api`.

### Autenticação e usuários

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/auth/register` | Registra um usuário. |
| POST | `/auth/login` | Realiza a autenticação. |
| GET | `/auth/me` | Retorna os dados do usuário autenticado. |

### Eventos

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/eventos` | Lista eventos. |
| GET | `/eventos/:id` | Consulta um evento. |
| POST | `/eventos` | Cadastra um evento. |
| PUT | `/eventos/:id` | Atualiza um evento. |
| DELETE | `/eventos/:id` | Exclui um evento. |

A listagem permite utilizar filtros por nome, categoria e data.

### Outros módulos

O código também possui implementações de serviços, repositories, controllers e arquivos de rotas relacionados a:

- **Atividades:** criação e consulta de atividades vinculadas a eventos.
- **Inscrições:** inscrição de participantes, cancelamento, consulta e gerenciamento da fila de espera.
- **Presenças:** registro e consulta de frequência dos participantes.
- **Certificados:** emissão, validação e consulta de certificados.

A disponibilização desses módulos depende de sua integração ao roteador principal da aplicação.

## Regras de negócio

O sistema contempla regras relacionadas ao funcionamento dos eventos e à participação dos usuários.

Entre elas:

- Inscrições são confirmadas enquanto houver vagas disponíveis.
- Quando a capacidade é atingida, novos participantes são direcionados à lista de espera.
- O cancelamento de uma inscrição confirmada permite promover o primeiro participante da fila.
- O registro de presença exige uma inscrição confirmada.
- A emissão de certificados exige presença confirmada na atividade correspondente.
- Um participante não pode cancelar a inscrição de outro usuário sem possuir a permissão adequada.

## Validação e tratamento de erros

O projeto utiliza Zod para validar os dados recebidos pela API.

Os schemas ficam organizados em `src/schemas`, enquanto o middleware `validate.middleware.js` integra as validações ao fluxo das requisições.

O tratamento de erros utiliza:

- `AppError.js` para erros controlados da aplicação.
- `asyncHandler.js` para encaminhamento de erros assíncronos.
- `errorHandler.js` para tratamento centralizado das exceções.

## Testes

O projeto possui um script de testes para verificar aspectos de integridade e validação.

Para executá-lo:

```bash
node src/tests/testeUsuarios.js
```

Os testes existentes verificam:
- Constantes de perfis.
- Validação de login.
- Validação de cadastro.
- Exigência do código de administrador.
- Validação de dados de eventos.

## Segurança

A aplicação utiliza alguns mecanismos de proteção:

- Consultas parametrizadas ao PostgreSQL.
- Hash de senhas com bcrypt.
- Autenticação baseada em JWT.
- Controle de acesso por perfil.
- Validação de entradas com Zod.
- Helmet para cabeçalhos HTTP.
- Configuração de CORS.
- Limite de tamanho para requisições JSON.

A configuração de segurança deve ser mantida atualizada conforme a evolução da aplicação.

## Autor

**Luiz Otávio de Lima Silva**

[GitHub — SisEve-Back](https://github.com/Luilu-star/SisEve-Back)
