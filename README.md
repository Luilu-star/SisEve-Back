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
npm run migrate
npm run test:legacy
npm test
npm run dev
~~~

## Migracoes do Banco de Dados
Execute npm run migrate para aplicar de forma idempotente todas as migracoes em migrations/ (registradas na tabela schema_migrations):
1. 001_initial_schema.sql — schema base do SisEve.
2. 002_security_and_constraints.sql — indices unicos (CPF, gerencia_evento, inscricao ativa, presenca, certificado), organizadorId em Evento e campos de perfil/evento.
3. 003_auth_sessions_and_otp.sql — tabelas email_verifications, password_resets e user_sessions.
4. 004_activities_notifications_support_audit.sql — tabelas inscricao_atividades, notificacoes, preferencias_notificacao, suporte_chamados e audit_logs.

## Documentacao OpenAPI
O contrato completo da API esta disponivel em docs/openapi.yaml (compativel com Swagger Editor / OpenAPI 3.0.3).
