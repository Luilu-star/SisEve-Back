const ROLES = Object.freeze({
  ADMIN: 'admin',
  ORGANIZADOR: 'organizador',
  ALUNO: 'aluno',
  EXTERNO: 'externo'
});

const ROLES_LISTA = Object.values(ROLES);
const ROLES_PARTICIPANTES = Object.freeze([ROLES.ALUNO, ROLES.EXTERNO]);

module.exports = { ROLES, ROLES_LISTA, ROLES_PARTICIPANTES };
