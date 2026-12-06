const { ROLES } = require('../constants/roles');

const profiles = Object.freeze({
  [ROLES.ADMIN]: 'Administrador',
  [ROLES.ORGANIZADOR]: 'Organizador',
  [ROLES.ALUNO]: 'Aluno',
  [ROLES.EXTERNO]: 'Participante Externo'
});

function getProfileLabel(role) {
  return profiles[String(role || '').toLowerCase()] || 'Participante';
}

module.exports = { profiles, getProfileLabel };
