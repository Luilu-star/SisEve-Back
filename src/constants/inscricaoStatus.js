const STATUS_INSCRICAO = Object.freeze({
  CONFIRMADA: 1,
  FILA_ESPERA: 2,
  CANCELADA: 3
});

const STATUS_INSCRICAO_TEXTO = Object.freeze({
  1: 'Confirmada',
  2: 'Lista de espera',
  3: 'Cancelada'
});

module.exports = { STATUS_INSCRICAO, STATUS_INSCRICAO_TEXTO };
