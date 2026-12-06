const assert = require('node:assert/strict');
const { ROLES, ROLES_LISTA } = require('../constants/roles');
const { registrarSchema, loginSchema } = require('../schemas/auth.schema');
const { criarEventoSchema } = require('../schemas/eventos.schema');

assert.ok(ROLES_LISTA.includes(ROLES.ADMIN));
assert.ok(ROLES_LISTA.includes(ROLES.ORGANIZADOR));
assert.ok(ROLES_LISTA.includes(ROLES.ALUNO));
assert.ok(ROLES_LISTA.includes(ROLES.EXTERNO));

const loginOk = loginSchema.safeParse({ body: { email: 'teste@ifce.edu.br', senha: '123' } });
assert.equal(loginOk.success, true);

const loginSiape = loginSchema.safeParse({ body: { identificador: '1234567', senha: '123' } });
assert.equal(loginSiape.success, true);

const regAdminSemCodigo = registrarSchema.safeParse({
  body: {
    nome: 'Admin Teste',
    email: 'admin@ifce.edu.br',
    senha: 'password123',
    cpf: '12345678901',
    desc: 'admin',
    key: 'ADM01'
  }
});
assert.equal(regAdminSemCodigo.success, false);

const evOk = criarEventoSchema.safeParse({
  body: {
    nome: 'Semana de Tecnologia',
    categoria: 'Academico',
    local: 'IFCE Cedro',
    capacidade: 100,
    horario: '08:00',
    data: '2026-12-20'
  }
});
assert.equal(evOk.success, true);

console.log('Todos os testes de schema e constantes passaram com sucesso.');
